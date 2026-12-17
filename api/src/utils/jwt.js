import "dotenv/config";
import jwt from "jsonwebtoken";

const secret = process.env.JWT_SECRET;
if (!secret || !/^(?:[0-9a-f]{2}){32,}$/i.test(secret)) {
  throw new Error("JWT_SECRET harus berisi minimal 32 byte acak dalam format heksadesimal");
}

const signingKey = Buffer.from(secret, "hex");
const issuer = "kkf-api";
const audience = "kkf-app";
const lifetime = 60 * 60;

export function issueAccessToken(user) {
  const iat = Math.floor(Date.now() / 1000);
  const token = jwt.sign({ iat, version: user.updated_at ?? null }, signingKey, {
    algorithm: "HS256",
    issuer,
    audience,
    subject: String(user.id_user),
    expiresIn: lifetime,
  });

  return { access_token: token, expires_at: (iat + lifetime) * 1000 };
}

export function verifyAccessToken(token) {
  return jwt.verify(token, signingKey, { algorithms: ["HS256"], issuer, audience });
}
