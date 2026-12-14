import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { hashPassword } from "../lib/security.mjs";

const password = randomBytes(18).toString("base64url");
const env = `APP_ORIGIN=http://localhost:3000
STORAGE_DRIVER=local
STORAGE_CONFIG_STYLE=provider
LOCAL_DATA_DIR=.local-data
DATA_KEY=${randomBytes(32).toString("hex")}
INDEX_KEY=${randomBytes(32).toString("hex")}
ADMIN_PASSWORD_HASH=${hashPassword(password)}
ALLOWED_DOMAINS=*
`;
await writeFile(".env.local", env, { flag: "wx", mode: 0o600 });
console.log(`Tài khoản: admin\nMật khẩu: ${password}\nLưu mật khẩu ở nơi an toàn; không chia sẻ.`);
