import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { hashPassword, isPasswordHash, verifyPassword } from "../src/utils/password.js";

const password = randomBytes(24).toString("hex");
const accountRoles = ["admin", "superAdmin", "sales", "aktivasi"];
const accounts = [];
const quotes = [
  { id_penawaran: 21, id_user: 3, status: "Disetujui" },
  { id_penawaran: 22, id_user: 1, status: "Disetujui" },
];
const expenses = [];
const token = {};
let server;
let origin;
let PenawaranModel;

function stubTable(rows, idColumn) {
  const filters = [];
  let operation = "read";
  let values;
  let single = false;
  let columns;
  const query = {
    select(selection) { columns = selection; return this; },
    order() { return this; },
    eq(key, value) { filters.push((row) => String(row[key]) === String(value)); return this; },
    match(fields) {
      for (const [key, value] of Object.entries(fields)) this.eq(key, value);
      return this;
    },
    neq(key, value) { filters.push((row) => row[key] !== value); return this; },
    single() { single = true; return this; },
    maybeSingle() { single = true; return this; },
    insert(data) { operation = "insert"; values = data; return this; },
    update(data) { operation = "update"; values = data; return this; },
    delete() { operation = "delete"; return this; },
    then(resolve, reject) {
      return Promise.resolve().then(() => {
        let selected = rows.filter((row) => filters.every((filter) => filter(row)));
        if (operation === "insert") {
          const nextId = Math.max(0, ...rows.map((row) => row[idColumn])) + 1;
          selected = [values].flat().map((value, index) => ({
            [idColumn]: nextId + index,
            ...value,
          }));
          rows.push(...selected);
        }
        if (operation === "update") selected.forEach((row) => Object.assign(row, values));
        if (operation === "delete") selected.forEach((row) => rows.splice(rows.indexOf(row), 1));
        const data = selected.map((row) => {
          const copy = { ...row };
          if (idColumn === "id_user" && !columns?.includes("kata_sandi")) delete copy.kata_sandi;
          return copy;
        });
        return { data: single ? data[0] ?? null : data, error: null };
      }).then(resolve, reject);
    },
  };
  return query;
}

async function api(path, { method = "GET", role, body } = {}) {
  const headers = {};
  if (role) headers.Authorization = `Bearer ${token[role]}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${origin}/api${path}`, {
    method, headers, signal: AbortSignal.timeout(8_000),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, headers: res.headers, body: await res.json() };
}

const login = (email_user, kata_sandi) => api("/auth/login", {
  method: "POST", body: { email_user, kata_sandi },
});

before(async () => {
  Object.assign(process.env, {
    NODE_ENV: "test", SUPABASE_URL: "http://127.0.0.1:1", SUPABASE_ANON_KEY: "fixture",
    SUPABASE_SECRET_KEY: "", SUPABASE_REQUIRE_SECRET: "false", TRUST_PROXY_HOPS: "0",
    JWT_SECRET: randomBytes(32).toString("hex"), DOTENV_CONFIG_QUIET: "true",
  });
  const hash = await hashPassword(password);
  accounts.push(...accountRoles.map((role, index) => ({
    id_user: index + 1, role_user: role, nama_user: role, email_user: `${role}@example.test`,
    kata_sandi: hash, updated_at: "2025-01-01T00:00:00Z",
  })));
  const { supabase } = await import("../src/config/database.js");
  const tables = {
    data_user: [accounts, "id_user"],
    data_penawaran: [quotes, "id_penawaran"],
    data_pengeluaran: [expenses, "id_pengeluaran"],
  };
  supabase.from = (name) => stubTable(...tables[name]);
  ({ PenawaranModel } = await import("../src/models/PenawaranModel.js"));
  const { default: app } = await import("../index.js");
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;

  for (const role of accountRoles) {
    const result = await login(`${role}@example.test`, password);
    assert.equal(result.status, 200);
    token[role] = result.body.access_token;
  }
});

after(() => server && new Promise((resolve) => server.close(resolve)));

test("Sales hanya membaca penawaran sendiri pada daftar berdasarkan status", async () => {
  const sales = await api("/penawaran/status/Disetujui", { role: "sales" });
  assert.equal(sales.status, 200);
  assert.deepEqual(sales.body.data.map((row) => row.id_penawaran), [21]);
  const admin = await api("/penawaran/status/Disetujui", { role: "admin" });
  assert.equal(admin.status, 200);
  assert.equal(admin.body.data.length, 2);
});

test("penambahan pengeluaran tunggal dan massal mengikuti pemilik penawaran", async () => {
  const expense = { item: "Fixture", harga_satuan: 10, jumlah: 2 };
  const create = (path, body, role = "sales") => api(path, { method: "POST", role, body });
  assert.equal((await create("/pengeluaran", { ...expense, id_penawaran: 21 })).status, 201);
  assert.equal((await create("/pengeluaran/penawaran/21", expense)).status, 201);
  assert.equal((await create("/pengeluaran/penawaran/21/multiple", { pengeluaranList: [expense] })).status, 201);
  assert.equal((await create("/pengeluaran", { ...expense, id_penawaran: 22 })).status, 403);
  assert.equal((await create("/pengeluaran/penawaran/22/multiple", { pengeluaranList: [expense] })).status, 403);
  assert.equal((await create("/pengeluaran", { ...expense, id_penawaran: 99 })).status, 404);
  assert.equal((await create("/pengeluaran", { ...expense, id_penawaran: 21 }, "aktivasi")).status, 403);
  assert.equal(expenses.length, 3);
  assert.ok(expenses.every((row) => String(row.id_penawaran) === "21"));
});

test("status awal dan status setelah edit ditentukan server", async () => {
  const updated = await PenawaranModel.updatePenawaran(21, { id_user: 3, status: "Disetujui" });
  assert.equal(updated[0].status, "Menunggu");
  const created = await PenawaranModel.createPenawaran({ id_user: 3, pelanggan: "Fixture", nomorKontrak: "TEST-1", status: "Disetujui" });
  assert.equal(created[0].status, "Menunggu");

  const changeStatus = (role) => api("/penawaran/21/status", {
    method: "PUT", role, body: { status: "Disetujui" },
  });
  assert.equal((await changeStatus("admin")).status, 403);
  assert.equal((await changeStatus("superAdmin")).status, 200);
  assert.equal(quotes[0].status, "Disetujui");
  assert.equal((await api("/penawaran/21", { method: "DELETE", role: "aktivasi" })).status, 403);
});

test("pengelolaan Super Admin dibatasi, dan semua jalur tulis memvalidasi kata sandi", async () => {
  const account = { nama_user: "Fixture", email_user: "new@example.test", role_user: "superAdmin", kata_sandi: password };
  const create = (body, role = "admin") => api("/admin/users", { method: "POST", role, body });
  assert.equal((await create(account)).status, 403);
  assert.equal((await api("/admin/users/2", { method: "PUT", role: "admin", body: { kata_sandi: password } })).status, 403);
  assert.equal((await api("/admin/users/2", { method: "DELETE", role: "admin" })).status, 403);
  const rejectedImport = await api("/admin/users/import", { method: "POST", role: "admin", body: { users: [account] } });
  assert.equal(rejectedImport.status, 400);
  assert.equal(rejectedImport.body.data.failed.length, 1);
  assert.equal((await create({ ...account, role_user: "sales", kata_sandi: "short" })).status, 400);
  assert.equal((await api("/admin/users/3", { method: "PUT", role: "admin", body: { kata_sandi: "short" } })).status, 400);
  const noPasswordImport = await api("/admin/users/import", {
    method: "POST", role: "admin", body: { users: [{ ...account, role_user: "sales", kata_sandi: "" }] },
  });
  assert.equal(noPasswordImport.status, 400);
  assert.equal((await create(account, "superAdmin")).status, 201);
  const stored = accounts.find((user) => user.email_user === account.email_user);
  assert.equal(isPasswordHash(stored.kata_sandi), true);
  assert.equal(await verifyPassword(password, stored.kata_sandi), true);
});

test("login mensyaratkan minimal delapan karakter", async () => {
  const eightCharacters = randomBytes(4).toString("hex");
  const sevenCharacters = eightCharacters.slice(0, 7);
  const email = "password-length@example.test";
  const account = {
    id_user: Math.max(...accounts.map((user) => user.id_user)) + 1,
    email_user: email,
    role_user: "sales",
    kata_sandi: await hashPassword(sevenCharacters),
    updated_at: "2025-01-01T00:00:00Z",
  };
  accounts.push(account);

  const tooShort = await login(email, sevenCharacters);
  assert.equal(tooShort.status, 400);
  assert.equal(tooShort.body.message, "Kata sandi minimal 8 karakter");

  account.kata_sandi = await hashPassword(eightCharacters);
  assert.equal((await login(email, eightCharacters)).status, 200);
});

test("login menyamakan kegagalan dan membatasi percobaan per akun", async () => {
  const known = await login("sales@example.test", "fixture-incorrect");
  const unknown = await login("unknown@example.test", "fixture-incorrect");
  assert.equal(known.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(known.body.message, unknown.body.message);
  for (let attempt = 1; attempt < 8; attempt++) {
    assert.equal((await login("unknown@example.test", "fixture-incorrect")).status, 401);
  }
  const limited = await login("unknown@example.test", "fixture-incorrect");
  assert.equal(limited.status, 429);
  assert.ok(limited.headers.get("retry-after"));
});
