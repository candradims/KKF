import { UserModel } from "../models/UserModel.js";
import { verifyAccessToken } from "../utils/jwt.js";

function rejectToken(res) {
  return res.set("WWW-Authenticate", 'Bearer realm="KKF"').status(401).json({
    success: false,
    message: "Sesi tidak valid atau kedaluwarsa. Silakan masuk kembali.",
  });
}

export const authenticate = async (req, res, next) => {
  const token = /^Bearer ([^\s]+)$/i.exec(req.get("Authorization") ?? "")?.[1];
  if (!token) return rejectToken(res);

  let claims;
  try {
    claims = verifyAccessToken(token);
  } catch {
    return rejectToken(res);
  }

  if (!Number.isSafeInteger(claims.exp) || typeof claims.sub !== "string" || !/^\d+$/.test(claims.sub)) {
    return rejectToken(res);
  }

  try {
    const user = await UserModel.getUserById(claims.sub);
    if (!user || claims.version !== (user.updated_at ?? null)) return rejectToken(res);

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

// Middleware untuk otorisasi role
export const authorize = (allowedRoles) => {
  return (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Pengguna belum terotentikasi",
        });
      }

      if (!allowedRoles.includes(req.user.role_user)) {
        return res.status(403).json({
          success: false,
          message: "Akses ditolak. Hak akses tidak mencukupi.",
        });
      }

      next();
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: "Kesalahan otorisasi",
        error: error.message,
      });
    }
  };
};

// Middleware khusus untuk admin
export const adminOnly = authorize(["admin", "superAdmin"]);

// Middleware khusus untuk sales
export const salesOnly = authorize(["sales"]);
export const penawaranEditors = authorize(["admin", "superAdmin", "sales"]);

// Middleware untuk admin dan sales
export const adminOrSales = authorize([
  "admin",
  "sales",
  "superAdmin",
  "aktivasi",
]);

// Middleware khusus untuk SuperAdmin saja
export const superAdminOnly = authorize(["superAdmin"]);

// Middleware khusus untuk role aktivasi (allow aktivasi and superAdmin)
export const aktivasiOnly = authorize(["aktivasi", "superAdmin"]);
