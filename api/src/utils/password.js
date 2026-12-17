import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const deriveKey = promisify(scrypt);
const hashPattern = /^scrypt\$v1\$([A-Za-z0-9_-]{22})\$([A-Za-z0-9_-]{43})$/;
const scryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export const isPasswordHash = (value) => typeof value === "string" && hashPattern.test(value);

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt, 32, scryptOptions);
  return `scrypt$v1$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function verifyPassword(password, storedPassword) {
  if (typeof password !== "string" || typeof storedPassword !== "string") return false;

  const match = hashPattern.exec(storedPassword);
  if (!match) {
    // Passwords from before the migration are upgraded after successful login.
    const supplied = createHash("sha256").update(password).digest();
    const legacy = createHash("sha256").update(storedPassword).digest();
    return timingSafeEqual(supplied, legacy);
  }

  const salt = Buffer.from(match[1], "base64url");
  const expectedKey = Buffer.from(match[2], "base64url");
  const suppliedKey = await deriveKey(password, salt, 32, scryptOptions);
  return timingSafeEqual(suppliedKey, expectedKey);
}
