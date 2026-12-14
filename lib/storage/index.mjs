import { createHash } from 'node:crypto';
import { config, groups, safePath, safeGroup } from './config.mjs';
import { seal, unseal, storageVersion } from '../security.mjs';
const loaders={local:()=>import('./providers/local.mjs'),blob:()=>import('./providers/blob.mjs'),firebase:()=>import('./providers/firebase.mjs'),supabase:()=>import('./providers/supabase.mjs')};
let instance, identity;
export async function getStorage(){const cfg=config();const id=createHash('sha256').update(JSON.stringify(cfg)).digest('hex');if(!instance||identity!==id){identity=id;instance=loaders[cfg.driver]().then(m=>m.createStorage(cfg)).catch(e=>{instance=undefined;throw e;});}return instance;}
export async function readRaw(p){return (await getStorage()).read(safePath(p));}
export async function writeRaw(p,raw,options={}){safePath(p);unseal(raw,p);return (await getStorage()).write(p,raw,options);}
export async function read(p){const row=await readRaw(p);return row?unseal(row.raw,p):null;}
export async function write(p,v,create=false){safePath(p);return (await getStorage()).write(p,seal(v,p),{create});}
export async function remove(p){return (await getStorage()).remove(safePath(p));}
export async function listPaths(prefix){safeGroup(prefix);return (await (await getStorage()).list(prefix)).map(safePath).sort();}
export async function scanEntries(prefix){const paths=await listPaths(prefix),out=[];for(let i=0;i<paths.length;i+=10){const batch=await Promise.all(paths.slice(i,i+10).map(async p=>({path:p,value:await read(p)})));out.push(...batch.filter(x=>x.value!==null));}return out;}
export async function scan(prefix){return (await scanEntries(prefix)).map(x=>x.value);}
export async function maintain({prefix='links',cursor='',apply=false,cleanup=false}={}){
 if(!groups.includes(prefix)||typeof cursor!=='string'||cursor.length>4096||typeof apply!=='boolean'||typeof cleanup!=='boolean')throw Error('Dữ liệu bảo trì không hợp lệ');
 const all=(await listPaths(prefix)).filter(p=>p>cursor),paths=all.slice(0,20),sdk=await getStorage();
 const result={prefix,next:all.length>20?paths.at(-1):null,checked:0,compressed:0,removed:0,savedBytes:0,skipped:0,apply};
 for(const p of paths){try{const row=await sdk.read(p);if(!row||!row.revision){result.skipped++;continue;}const {raw,revision}=row,value=unseal(raw,p);result.checked++;
 const cutoff=new Date(Date.now()+7*3600000-7*86400000).toISOString().slice(0,10);
 const expired=cleanup&&((prefix==='sessions'&&Number.isFinite(value.expires)&&value.expires<Date.now())||(prefix==='visits'&&/^\d{4}-\d{2}-\d{2}$/.test(value.day)&&value.day<cutoff));
 if(expired){if(apply)await sdk.remove(p,revision);result.removed++;result.savedBytes+=raw.length;continue;}
 if(storageVersion(raw)===3)continue;const packed=seal(value,p),saving=raw.length-packed.length;if(saving<=0)continue;
 if(apply)await sdk.write(p,packed,{revision});result.compressed++;result.savedBytes+=saving;
 }catch{result.skipped++;}}
 return result;
}
