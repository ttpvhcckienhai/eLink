import { timingSafeEqual } from 'node:crypto';
import { index, unseal } from '../security.mjs';
import { groups, safePath } from './config.mjs';
import * as db from './index.mjs';
const transferable = groups.filter(g=>g!=='sessions');
const maxBytes=128*1024*1024;
export async function exportData() {
  const rows=[];
  for(const group of transferable)for(const path of await db.listPaths(group)){
    const r=await db.readRaw(path);if(!r)throw Error('Dữ liệu nguồn thay đổi trong khi xuất');unseal(r.raw,path);rows.push({path,payload:r.raw.toString('base64')});
  }
  const payload=JSON.stringify({version:1,createdAt:new Date().toISOString(),rows});
  const bundle=JSON.stringify({payload,signature:index('elink-export:'+payload)});
  if(Buffer.byteLength(bundle)>maxBytes)throw Error('Gói xuất vượt 128 MiB');
  return bundle;
}
export function validateBundle(raw){
  if(Buffer.byteLength(raw)>maxBytes)throw Error('Gói nhập vượt 128 MiB');
  const doc=JSON.parse(raw);if(typeof doc.payload!=='string'||typeof doc.signature!=='string'||!/^([a-f0-9]{64})$/.test(doc.signature))throw Error('Gói dữ liệu không hợp lệ');
  if(!timingSafeEqual(Buffer.from(doc.signature,'hex'),Buffer.from(index('elink-export:'+doc.payload),'hex')))throw Error('Sai INDEX_KEY hoặc gói dữ liệu đã bị thay đổi');
  const data=JSON.parse(doc.payload);if(data.version!==1||!Array.isArray(data.rows))throw Error('Phiên bản gói không hợp lệ');
  const seen=new Set();return data.rows.map(row=>{const path=safePath(row.path);if(!transferable.includes(path.split('/')[0])||seen.has(path)||typeof row.payload!=='string')throw Error('Bản ghi không hợp lệ hoặc trùng');seen.add(path);const raw=Buffer.from(row.payload,'base64');unseal(raw,path);return {path,raw};});
}
export async function importData(bundle,{apply=false,verify=false}={}){
  const rows=validateBundle(bundle),missing=[],conflicts=[];let identical=0;
  for(const row of rows){const old=await db.readRaw(row.path);if(!old)missing.push(row);else if(old.raw.equals(row.raw))identical++;else conflicts.push(row.path);}
  const result={total:rows.length,identical,missing:missing.length,conflicts:conflicts.length,extra:0,created:0};
  if(verify){const source=new Set(rows.map(r=>r.path));for(const group of transferable)for(const p of await db.listPaths(group))if(!source.has(p))result.extra++;return {...result,ok:!result.missing&&!result.conflicts&&!result.extra};}
  if(conflicts.length)throw Error('Có '+conflicts.length+' bản ghi xung đột; không ghi đè dữ liệu đích');
  if(apply){for(const row of missing){await db.writeRaw(row.path,row.raw,{create:true});const saved=await db.readRaw(row.path);if(!saved?.raw.equals(row.raw))throw Error('Xác minh bản ghi vừa nhập thất bại');result.created++;}}
  return result;
}
