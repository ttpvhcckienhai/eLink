import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { hashPassword } from "../lib/security.mjs";

const password = randomBytes(18).toString("base64url"),
  secret = randomBytes(20);
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
let bits = 0,
  value = 0,
  base32 = "";
for (const byte of secret) {
  value = (value << 8) | byte;
  bits += 8;
  while (bits >= 5) {
    base32 += alphabet[(value >>> (bits - 5)) & 31];
    bits -= 5;
  }
}
if (bits) base32 += alphabet[(value << (5 - bits)) & 31];
const env = `APP_ORIGIN=http://localhost:3000\nSTORAGE_DRIVER=local\nDATA_KEY=${randomBytes(32).toString("hex")}\nINDEX_KEY=${randomBytes(32).toString("hex")}\nADMIN_PASSWORD_HASH=${hashPassword(password)}\nADMIN_TOTP_SECRET=${secret.toString("hex")}\nALLOWED_DOMAINS=*\n`;
await writeFile(".env.local", env, { flag: "wx", mode: 0o600 });
console.log(
  "Tài khoản: admin\nMật khẩu: " +
    password +
    "\nTOTP Base32: " +
    base32 +
    "\nNhập khóa vào ứng dụng Authenticator (SHA1, 6 số, 30 giây). Lưu an toàn; không chia sẻ.",
);
