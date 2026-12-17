import { UserModel } from "../models/UserModel.js";
import { randomBytes } from "node:crypto";
import { hashPassword, isPasswordHash, verifyPassword } from "../utils/password.js";
import { issueAccessToken } from "../utils/jwt.js";

const dummyPasswordHash = hashPassword(randomBytes(32));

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

      if (Array.from(kata_sandi).length < 8) {
        return res.status(400).json({
          success: false,
          message: "Kata sandi minimal 8 karakter",
        });
      }

      const user = await UserModel.getUserByEmail(email_user.trim(), { includePassword: true });
      const hasHash = isPasswordHash(user?.kata_sandi);
      // Jalankan scrypt juga untuk email yang tidak terdaftar dan data legacy.
      const verifiedHash = await verifyPassword(kata_sandi, hasHash ? user.kata_sandi : await dummyPasswordHash);
      const passwordMatches = hasHash ? verifiedHash : await verifyPassword(kata_sandi, user?.kata_sandi);
      if (!user || !passwordMatches) {
        return res.status(401).json({
          success: false,
          message: "Email atau kata sandi salah",
        });
      }

      if (!hasHash) {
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
