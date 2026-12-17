import { UserModel } from "../models/UserModel.js";
import { isPasswordHash, verifyPassword } from "../utils/password.js";
import { issueAccessToken } from "../utils/jwt.js";

export class AuthController {
  // Login
  static async login(req, res) {
    try {
      const { email_user, kata_sandi } = req.body ?? {};

      if (typeof email_user !== "string" || !email_user || typeof kata_sandi !== "string" || !kata_sandi) {
        return res.status(400).json({
          success: false,
          message: "Email dan kata sandi wajib diisi",
        });
      }

      const user = await UserModel.getUserByEmail(email_user, { includePassword: true });

      // Periksa apakah user ditemukan
      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Email tidak ditemukan",
        });
      }

      // Periksa password
      if (!(await verifyPassword(kata_sandi, user.kata_sandi))) {
        return res.status(401).json({
          success: false,
          message: "Password salah",
        });
      }

      if (!isPasswordHash(user.kata_sandi)) {
        const upgradedUser = await UserModel.upgradeLegacyPassword(user);
        if (!upgradedUser) {
          return res.status(409).json({
            success: false,
            message: "Data pengguna berubah. Silakan masuk kembali.",
          });
        }
        user.updated_at = upgradedUser.updated_at;
      }

      const userResponse = {
        id_user: user.id_user,
        nama_user: user.nama_user,
        email_user: user.email_user,
        role_user: user.role_user,
        target_nr: user.target_nr || null,
        created_at: user.created_at,
        updated_at: user.updated_at,
      };

      res.set("Cache-Control", "no-store").status(200).json({
        success: true,
        data: userResponse,
        ...issueAccessToken(user),
      });
    } catch (error) {
      console.error("❌ Login error:", error);
      res.status(500).json({
        success: false,
        message: "Kesalahan server internal",
        error: error.message,
      });
    }
  }

  // Ambil profil pengguna saat ini
  static async getProfile(req, res) {
    try {
      const { kata_sandi: _, ...userWithoutPassword } = req.user;

      res.status(200).json({
        success: true,
        message: "Profil berhasil diambil",
        data: userWithoutPassword,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Gagal mengambil profil",
        error: error.message,
      });
    }
  }
}
