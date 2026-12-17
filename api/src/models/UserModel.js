import { supabase } from "../config/database.js";
import { hashPassword, isPasswordHash } from "../utils/password.js";

const userColumns = "id_user, nama_user, tanggal, email_user, role_user, target_nr, created_at, updated_at";

export class UserModel {
  // Ambil semua pengguna
  static async getAllUsers() {
    const { data, error } = await supabase
      .from("data_user")
      .select(userColumns);

    if (error) throw new Error(error.message);
    return data;
  }

  // Ambil pengguna berdasarkan ID
  static async getUserById(id) {
    try {
      console.log("🔍 Searching user by ID:", id);

      const { data, error } = await supabase
        .from("data_user")
        .select(userColumns)
        .eq("id_user", id)
        .maybeSingle();

      if (error) {
        console.error("❌ Supabase error in getUserById:", error);
        throw error;
      }

      console.log("📋 User search result:", data);
      return data;
    } catch (error) {
      console.error("❌ Error in getUserById:", error);
      throw new Error(`Gagal mengambil data pengguna: ${error.message}`);
    }
  }

  // Ambil pengguna berdasarkan email
  static async getUserByEmail(email, { includePassword = false } = {}) {
    try {
      console.log("🔍 Searching user by email:", email);

      const { data, error } = await supabase
        .from("data_user")
        .select(includePassword ? `${userColumns}, kata_sandi` : userColumns)
        .eq("email_user", email)
        .maybeSingle();

      if (error) {
        console.error("❌ Supabase error in getUserByEmail:", error);
        throw error;
      }

      return data;
    } catch (error) {
      console.error("❌ Error in getUserByEmail:", error);
      throw new Error(
        `Gagal mengambil data pengguna berdasarkan email: ${error.message}`
      );
    }
  }

  static async upgradeLegacyPassword(user) {
    if (typeof user.kata_sandi !== "string" || isPasswordHash(user.kata_sandi)) return false;

    // Match the last update timestamp so a concurrent edit or reset wins over migration.
    const query = supabase.from("data_user").update({
      kata_sandi: await hashPassword(user.kata_sandi),
      updated_at: new Date().toISOString(),
    }).eq("id_user", user.id_user);
    const { data, error } = await (user.updated_at == null
      ? query.is("updated_at", null)
      : query.eq("updated_at", user.updated_at))
      .select("updated_at");

    if (error) throw new Error(`Gagal memigrasikan kata sandi (${error.code})`);
    return data[0] ?? null;
  }

  // Buat pengguna baru
  static async createUser(userData) {
    try {
      const userDataToInsert = {
        nama_user: userData.nama_user,
        tanggal: new Date().toISOString().split("T")[0],
        email_user: userData.email_user,
        kata_sandi: await hashPassword(userData.kata_sandi),
        role_user: userData.role_user,
        target_nr: userData.target_nr || null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from("data_user")
        .insert([userDataToInsert])
        .select(userColumns);

      if (error) {
        console.error("❌ Supabase insert error:", error);
        console.error("Error details:", error.details);
        console.error("Error hint:", error.hint);
        console.error("Error code:", error.code);
        throw new Error(error.message);
      }

      console.log("✅ User created successfully:", data);
      return data;
    } catch (error) {
      console.error("❌ Create user error:", error);
      throw new Error(`Gagal membuat data pengguna: ${error.message}`);
    }
  }

  // Perbarui pengguna
  static async updateUser(id, userData, { excludeSuperAdmin = false } = {}) {
    try {
      console.log("📝 UserModel - Updating user with id:", id);

      // Validasi ID
      if (!id) {
        throw new Error("User ID tidak boleh kosong");
      }

      // Validasi userData tidak kosong
      if (!userData || Object.keys(userData).length === 0) {
        throw new Error("Data update tidak boleh kosong");
      }

      // Tambahkan updated_at
      const updateData = {
        ...userData,
        updated_at: new Date().toISOString(),
      };
      if (Object.hasOwn(updateData, "kata_sandi")) {
        updateData.kata_sandi = await hashPassword(updateData.kata_sandi);
      }

      const query = supabase
        .from("data_user")
        .update(updateData)
        .eq("id_user", id);
      if (excludeSuperAdmin) query.neq("role_user", "superAdmin");
      const { data, error } = await query.select(userColumns);

      if (error) {
        console.error("❌ Supabase error in updateUser:", error);
        console.error("❌ Error code:", error.code);
        console.error("❌ Error message:", error.message);
        console.error("❌ Error details:", error.details);
        throw new Error(`Supabase error: ${error.message}`);
      }

      console.log("✅ User updated successfully:", data);
      return data;
    } catch (error) {
      console.error("❌ Error in updateUser:", error);
      throw new Error(`Gagal memperbarui data pengguna: ${error.message}`);
    }
  }

  // Hapus pengguna
  static async deleteUser(id, { excludeSuperAdmin = false } = {}) {
    try {
      console.log("🗑️ Deleting user with id:", id);

      const query = supabase
        .from("data_user")
        .delete()
        .eq("id_user", id);
      if (excludeSuperAdmin) query.neq("role_user", "superAdmin");
      const { data, error } = await query.select(userColumns);

      if (error) {
        console.error("❌ Supabase error in deleteUser:", error);
        throw error;
      }

      console.log("✅ User deleted successfully:", data);
      return data;
    } catch (error) {
      console.error("❌ Error in deleteUser:", error);
      throw new Error(`Gagal menghapus data pengguna: ${error.message}`);
    }
  }

  // Ambil pengguna berdasarkan role
  static async getUsersByRole(role) {
    try {
      const { data, error } = await supabase
        .from("data_user")
        .select(userColumns)
        .eq("role_user", role);
      if (error) throw error;
      return data;
    } catch (error) {
      throw new Error(
        `Gagal mengambil data pengguna berdasarkan role: ${error.message}`
      );
    }
  }

  // Ambil pengguna berdasarkan nama (case-insensitive)
  static async getUserByName(name) {
    try {
      if (!name) return null;
      const search = name.trim();
      const { data, error } = await supabase
        .from("data_user")
        .select(userColumns)
        .ilike("nama_user", search)
        .maybeSingle();

      if (error) {
        console.error("❌ Supabase error in getUserByName:", error);
        throw error;
      }

      return data;
    } catch (error) {
      console.error("❌ Error in getUserByName:", error);
      throw new Error(
        `Gagal mengambil pengguna berdasarkan nama: ${error.message}`
      );
    }
  }

  // Ambil daftar role unik dari tabel data_user
  static async getDistinctRoles() {
    try {
      const { data, error } = await supabase
        .from("data_user")
        .select("role_user");

      if (error) {
        console.error("❌ Supabase error in getDistinctRoles:", error);
        throw error;
      }

      const roles = Array.isArray(data)
        ? Array.from(new Set(data.map((r) => r.role_user).filter(Boolean)))
        : [];

      return roles;
    } catch (error) {
      console.error("❌ Error in getDistinctRoles:", error);
      throw new Error(`Gagal mengambil daftar role: ${error.message}`);
    }
  }
}
