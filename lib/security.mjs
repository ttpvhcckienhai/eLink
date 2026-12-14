import {gzipSync,gunzipSync} from 'node:zlib';
import {randomBytes,createCipheriv,createDecipheriv,createHmac,scryptSync,timingSafeEqual} from 'node:crypto';
export const randomToken=()=>randomBytes(32).toString('base64url');
function key(name){const k=Buffer.from(process.env[name]||'','hex');if(k.length!==32)throw Error('Missing key: '+name);return k;}
export function index(value){return createHmac('sha256',key('INDEX_KEY')).update(value).digest('hex');}
const MAGIC=Buffer.from('ELK3');
const MAX=64*1024*1024;
export function storageVersion(raw){const b=Buffer.from(raw);return b.subarray(0,4).equals(MAGIC)?3:JSON.parse(b.toString()).v;}
export function seal(value,path){
 const plain=Buffer.from(JSON.stringify(value));if(plain.length>MAX)throw Error('Dữ liệu quá lớn');
 const zipped=gzipSync(plain,{level:6});const flag=zipped.length<plain.length?1:0;
 const header=Buffer.concat([MAGIC,Buffer.from([flag])]);const iv=randomBytes(12);
 const c=createCipheriv('aes-256-gcm',key('DATA_KEY'),iv);c.setAAD(Buffer.concat([header,Buffer.from(path)]));
 const data=Buffer.concat([c.update(flag?zipped:plain),c.final()]);return Buffer.concat([header,iv,c.getAuthTag(),data]);
}
export function unseal(raw,path){
 const b=Buffer.from(raw);let bytes,compressed;
 if(b.subarray(0,4).equals(MAGIC)){
  if(b.length<33||b[4]>1)throw Error('Version');const c=createDecipheriv('aes-256-gcm',key('DATA_KEY'),b.subarray(5,17));c.setAAD(Buffer.concat([b.subarray(0,5),Buffer.from(path)]));c.setAuthTag(b.subarray(17,33));bytes=Buffer.concat([c.update(b.subarray(33)),c.final()]);compressed=b[4]===1;
 }else{const e=JSON.parse(b.toString());if(e.v!==1&&e.v!==2)throw Error('Version');const c=createDecipheriv('aes-256-gcm',key('DATA_KEY'),Buffer.from(e.iv,'hex'));c.setAAD(Buffer.from(e.v===1?path:`v2:${path}`));c.setAuthTag(Buffer.from(e.tag,'hex'));bytes=Buffer.concat([c.update(Buffer.from(e.data,'base64')),c.final()]);compressed=e.v===2;}
 return JSON.parse((compressed?gunzipSync(bytes,{maxOutputLength:MAX}):bytes).toString());
}
export function hashPassword(p){if(typeof p!=='string'||p.length<12||p.length>128)throw Error('Mật khẩu cần 12-128 ký tự');const salt=randomBytes(16).toString('hex');return salt+':'+scryptSync(p,salt,64,{N:32768,maxmem:64*1024*1024}).toString('hex');}
export function verifyPassword(p,h){try{if(typeof p!=='string'||p.length>128)return false;const [salt,digest]=h.split(':');const a=Buffer.from(digest,'hex'),b=scryptSync(p,salt,64,{N:32768,maxmem:64*1024*1024});return a.length===b.length&&timingSafeEqual(a,b);}catch{return false;}}
export function validateSlug(s){return typeof s==='string'&&/^[a-z0-9][a-z0-9_-]{2,63}$/.test(s)&&!['admin','api','login','favicon','robots','settings'].includes(s);}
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
  if (!allowed.includes("*") && !allowed.some((d) => u.hostname === d || u.hostname.endsWith(`.${d}`))) {
    throw new Error("Tên miền đích chưa được cấp phép");
  }
  return u.href;
}
