import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
export const randomToken = () => randomBytes(32).toString("base64url");
function key(name) {
  const k = Buffer.from(process.env[name] || "", "hex");
  if (k.length !== 32) throw Error(`Missing key: ${name}`);
  return k;
}
export function index(value) {
  return createHmac("sha256", key("INDEX_KEY")).update(value).digest("hex");
}
export function seal(value, path) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key("DATA_KEY"), iv);
  c.setAAD(Buffer.from(path));
  const data = Buffer.concat([c.update(JSON.stringify(value)), c.final()]);
  return JSON.stringify({
    v: 1,
    iv: iv.toString("hex"),
    tag: c.getAuthTag().toString("hex"),
    data: data.toString("base64"),
  });
}
export function unseal(raw, path) {
  const e = JSON.parse(raw);
  if (e.v !== 1) throw Error("Version");
  const c = createDecipheriv("aes-256-gcm", key("DATA_KEY"), Buffer.from(e.iv, "hex"));
  c.setAAD(Buffer.from(path));
  c.setAuthTag(Buffer.from(e.tag, "hex"));
  return JSON.parse(Buffer.concat([c.update(Buffer.from(e.data, "base64")), c.final()]).toString());
}
export function hashPassword(p) {
  if (typeof p !== "string" || p.length < 12 || p.length > 128)
    throw Error("Mật khẩu cần 12-128 ký tự");
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(p, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 }).toString("hex")}`;
}
export function verifyPassword(p, h) {
  try {
    if (typeof p !== "string" || p.length > 128) return false;
    const [salt, digest] = h.split(":");
    const a = Buffer.from(digest, "hex"),
      b = scryptSync(p, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 });
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
export function totp(secret, now = Date.now()) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 30000)));
  const h = createHmac("sha1", Buffer.from(secret, "hex")).update(counter).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1000000).padStart(6, "0");
}
export function verifyTotp(secret, code) {
  return (
    /^[0-9]{6}$/.test(code || "") &&
    [-1, 0, 1].some((n) => totp(secret, Date.now() + n * 30000) === code)
  );
}
export function validateSlug(s) {
  return (
    typeof s === "string" &&
    /^[a-z0-9][a-z0-9_-]{2,63}$/.test(s) &&
    !["admin", "api", "login", "favicon", "robots", "settings"].includes(s)
  );
}
export function validateUrl(raw) {
  if (typeof raw !== "string" || raw.length > 8192) {
    throw new Error("URL đích không hợp lệ");
  }
  let u;
  try {
    u = new URL(raw);
  } catch {
    throw new Error("URL đích không hợp lệ");
  }
  const allowed = (process.env.ALLOWED_DOMAINS || "gov.vn")
    .split(",")
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  if (u.protocol !== "https:" || u.username || u.password || u.port) {
    throw new Error("URL phải dùng HTTPS, không chứa thông tin đăng nhập hoặc cổng tùy chỉnh");
  }
  if (
    !allowed.includes("*") &&
    !allowed.some((d) => u.hostname === d || u.hostname.endsWith(`.${d}`))
  ) {
    throw new Error("Tên miền đích chưa được cấp phép");
  }
  return u.href;
}
