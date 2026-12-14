import { recordVisit, visitSummary } from './analytics.mjs';
import {randomInt} from 'node:crypto';
import {index,randomToken,hashPassword,verifyPassword,validateSlug,validateUrl} from './security.mjs';
import * as db from './storage/index.mjs';
import {eventEntries,compact,retention} from './compaction.mjs';
export class HttpError extends Error{constructor(status,message){super(message);this.status=status;}}
const fail=(s,m)=>{throw new HttpError(s,m)};
const path=(type,id)=>`${type}/${index(type+':'+id)}.enc`;
const read=(type,id)=>db.read(path(type,id));const write=(type,id,v,create=false)=>db.write(path(type,id),v,create);const remove=(type,id)=>db.remove(path(type,id));
const publicLink=({passwordHash,...l})=>({...l,hasPassword:!!passwordHash});
const publicUser=({passwordHash,totpSecret,version,...u})=>({...u});
async function audit(actor,action,target){await write('audit',randomToken(),{actor,action,target,at:new Date().toISOString()},true);}
async function user(name){if(name==='admin')return {name,role:'admin',active:true,passwordHash:process.env.ADMIN_PASSWORD_HASH};return read('users',name);}
export async function session(token){if(!token||!/^[\w-]{43}$/.test(token))return null;const s=await read('sessions',token);if(!s||s.expires<Date.now())return null;const u=await user(s.name);if(!u?.active||s.version!==(u.version||u.passwordHash))return null;return {name:u.name,role:u.role};}
export async function login({name,password}){if(typeof name!=='string'||!/^[a-z0-9_.-]{3,40}$/.test(name))fail(401,'Thông tin đăng nhập không hợp lệ');const u=await user(name);if(!u?.active||!verifyPassword(password,u.passwordHash))fail(401,'Thông tin đăng nhập không hợp lệ');const token=randomToken();await write('sessions',token,{name,version:u.version||u.passwordHash,expires:Date.now()+8*3600000},true);await audit(name,'login',name);return token;}
export async function logout(token){if(token&&/^[\w-]{43}$/.test(token))await remove('sessions',token);}
export async function getLink(slug){return validateSlug(slug)?read('links',slug):null;}
export function available(l){return l?.active&&(!l.expiresAt||Date.parse(l.expiresAt)>Date.now());}
export async function resolve(slug,actor,password){const l=await getLink(slug);return resolveLink(l,actor,password);}
export async function resolveLink(l,actor,password){if(!available(l))fail(404,'Liên kết không tồn tại hoặc đã hết hạn');if(l.access==='internal'&&!actor)fail(401,'Cần đăng nhập');if(l.access==='protected'&&!verifyPassword(password,l.passwordHash))fail(403,'Cần mật khẩu chính xác');const url=checkedUrl(l.url);await recordVisit(l.slug);return url;}
function checkedUrl(raw) {
  try {
    return validateUrl(raw);
  } catch (error) {
    fail(400, error.message);
  }
}
function requireRole(actor,roles){if(!actor)fail(401,'Cần đăng nhập');if(!roles.includes(actor.role))fail(403,'Không có quyền');}
function canEdit(a,l){return a.role==='admin'||(a.role==='editor'&&l.owner===a.name);}
function string(v,max,required=false){if(typeof v!=='string'||v.length>max||(required&&!v.trim()))fail(400,'Dữ liệu không hợp lệ');return v.trim();}
export async function listLinks(a){requireRole(a,['admin','editor','viewer']);return (await db.scan('links')).filter(l=>a.role==='admin'||l.owner===a.name||(a.role==='viewer'&&l.access==='internal')).map(l=>{const v=publicLink(l);if(a.role==='viewer')delete v.url;return v;});}
export async function saveLink(a,b,editing=false){requireRole(a,['admin','editor']);let slug=b.slug; if(!editing&&!slug){for(let i=0;i<20;i++){const alphabet='abcdefghijklmnopqrstuvwxyz0123456789';slug=Array.from({length:5},()=>alphabet[randomInt(alphabet.length)]).join('');if(validateSlug(slug)&&!await getLink(slug))break;slug='';}if(!slug)fail(503,'Không thể sinh mã, vui lòng thử lại');}if(!validateSlug(slug)||(!editing&&!/^[a-z0-9]{4,6}$/.test(slug)))fail(400,'Mã mới phải gồm 4-6 chữ cái thường hoặc chữ số');const old=await getLink(slug);if(editing&&(!old||!canEdit(a,old)))fail(404,'Không tìm thấy liên kết');if(!editing&&old)fail(409,'Mã đã tồn tại');if(!['public','unlisted','protected','internal'].includes(b.access))fail(400,'Chế độ không hợp lệ');if(b.expiresAt&&(!Number.isFinite(Date.parse(b.expiresAt))))fail(400,'Ngày hết hạn không hợp lệ');let passwordHash;if(b.access==='protected'){passwordHash=b.password?hashPassword(b.password):old?.passwordHash;if(!passwordHash)fail(400,'Cần mật khẩu liên kết');}const l={slug,title:string(b.title,200,true),url:checkedUrl(b.url),category:string(b.category||'',100),access:b.access,active:b.active!==false,expiresAt:b.expiresAt?new Date(b.expiresAt).toISOString():null,owner:old?.owner||a.name,createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString(),passwordHash};await write('links',slug,l,!editing);await audit(a.name,editing?'update':'create',slug);return publicLink(l);}
export async function deleteLink(a,slug){requireRole(a,['admin']);if(!await getLink(slug))fail(404,'Không tìm thấy');await remove('links',slug);await audit(a.name,'delete',slug);}
export async function listUsers(a){requireRole(a,['admin']);return [publicUser(await user('admin')),...(await db.scan('users')).map(publicUser)];}
export async function saveUser(a,b){requireRole(a,['admin']);if(!/^[a-z0-9_.-]{3,40}$/.test(b.name||'')||b.name==='admin'||!['editor','viewer'].includes(b.role))fail(400,'Tài khoản không hợp lệ');const old=await user(b.name);const passwordHash=b.password?hashPassword(b.password):old?.passwordHash;if(!passwordHash)fail(400,'Cần mật khẩu');const u={name:b.name,role:b.role,active:b.active!==false,passwordHash,version:randomToken()};await write('users',u.name,u,!old);await audit(a.name,'user.save',u.name);return publicUser(u);}
export async function logs(a){requireRole(a,['admin']);return (await eventEntries('audit')).map(r=>r.value).sort((a,b)=>b.at.localeCompare(a.at)).slice(0,300);}
export async function backup(a){requireRole(a,['admin']);const data={version:1,at:new Date().toISOString(),links:await db.scan('links'),users:await db.scan('users')};const id=randomToken();data.id=id;await write('backups',id,data,true);await audit(a.name,'backup',id);return {id,at:data.at,links:data.links.length,users:data.users.length};}
export async function backups(a){requireRole(a,['admin']);return (await db.scan('backups')).map(x=>({id:x.id,at:x.at,links:x.links.length,users:x.users.length}));}

export async function restore(a,id){requireRole(a,['admin']);if(!/^[\w-]{43}$/.test(id||''))fail(400,'Mã sao lưu không hợp lệ');const b=await read('backups',id);if(!b||b.version!==1)fail(404,'Không tìm thấy bản sao lưu');let restored=0,skipped=0;for(const l of b.links){if(await getLink(l.slug)){skipped++;continue;}checkedUrl(l.url);if(!validateSlug(l.slug))fail(400,'Mã liên kết không hợp lệ');await write('links',l.slug,l,true);restored++;}await audit(a.name,'restore.links',id);return {restored,skipped};}

export async function statistics(a){return visitSummary(await listLinks(a));}

export async function overview(a){const links=await listLinks(a);return {links,statistics:await visitSummary(links)};}
export async function maintenance(a,b){requireRole(a,['admin']);const result=b.action==='compact'?await compact(b.prefix,b.apply,b.cursor):b.action==='retention'?await retention(b):await db.maintain(b);return result;}

export async function systemInfo(a){requireRole(a,['admin']);const {config}=await import('./storage/config.mjs');const {driver,namespace}=config();return {driver,namespace,version:'1.7.1'};}
