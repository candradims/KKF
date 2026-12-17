import { supabase } from "../config/database.js";
import { UserModel } from "../models/UserModel.js";
import { isPasswordHash } from "../utils/password.js";

const args = process.argv.slice(2);
const apply = args.length === 1 && args[0] === "--apply";
const batchSize = 100;

async function migratePasswords() {
  const counts = { hashed: 0, legacy: 0, migrated: 0, changed: 0, unset: 0 };
  let lastId = null;

  while (true) {
    const page = supabase.from("data_user")
      .select("id_user, kata_sandi, updated_at")
      .order("id_user")
      .limit(batchSize);
    const { data: users, error } = await (lastId === null ? page : page.gt("id_user", lastId));
    if (error) throw new Error(`Gagal membaca akun (${error.code})`);
    if (users.length === 0) break;

    for (const user of users) {
      if (isPasswordHash(user.kata_sandi)) {
        counts.hashed++;
      } else if (typeof user.kata_sandi !== "string") {
        counts.unset++;
      } else {
        counts.legacy++;
        if (apply) {
          const migrated = await UserModel.upgradeLegacyPassword(user);
          counts[migrated ? "migrated" : "changed"]++;
        }
      }
    }

    lastId = users.at(-1).id_user;
  }

  console.log(apply ? "Hasil migrasi kata sandi" : "Pemeriksaan kata sandi tanpa perubahan");
  console.log(`Sudah di-hash ${counts.hashed}, masih plaintext ${counts.legacy - counts.migrated}, belum diisi ${counts.unset}.`);
  if (apply) {
    console.log(`Berhasil di-hash ${counts.migrated}, berubah selama migrasi ${counts.changed}.`);
    if (counts.changed > 0) process.exitCode = 1;
  }
}

try {
  if (args.length && !apply) throw new Error("Gunakan tanpa argumen atau dengan --apply");
  await migratePasswords();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
