import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const requireSecret = process.env.SUPABASE_REQUIRE_SECRET === "true" ||
  (process.env.NODE_ENV === "production" && process.env.SUPABASE_REQUIRE_SECRET !== "false");
const supabaseKey = secretKey || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("SUPABASE_URL dan kunci Supabase harus dikonfigurasi");
}
if ((requireSecret || secretKey) && !secretKey?.startsWith("sb_secret_")) {
  throw new Error("Konfigurasi ini memerlukan SUPABASE_SECRET_KEY khusus backend");
}
const parsedUrl = new URL(supabaseUrl);
const localHttp = parsedUrl.protocol === "http:" &&
  ["localhost", "127.0.0.1", "[::1]"].includes(parsedUrl.hostname);
if (parsedUrl.protocol !== "https:" && (requireSecret || secretKey || !localHttp)) {
  throw new Error("SUPABASE_URL harus menggunakan HTTPS");
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

export const testConnection = async () => {
  try {
    const { data, error } = await supabase.from("").select("*").limit(1);
    if (error && error.code !== "PGRST116") {
      throw error;
    }
    console.log("✅ Supabase connection successful");
    return true;
  } catch (error) {
    console.error("❌ Supabase connection failed:", error.message);
    return false;
  }
};

export const db = {
  select: (table) => supabase.from(table).select("*"),

  selectColumns: (table, columns) => supabase.from(table).select(columns),

  insert: (table, data) => supabase.from(table).insert(data).select(),

  update: async (table, data, condition) => {
    console.log(`📊 DB Update on table ${table}:`, { data, condition });
    return supabase.from(table).update(data).match(condition).select();
  },

  delete: (table, condition) =>
    supabase.from(table).delete().match(condition).select(),

  findOne: (table, condition) =>
    supabase.from(table).select("*").match(condition).single(),

  count: (table, condition = {}) =>
    supabase
      .from(table)
      .select("*", { count: "exact", head: true })
      .match(condition),
};

export { supabase };
export default supabase;
