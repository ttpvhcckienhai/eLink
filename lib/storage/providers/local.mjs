import { mkdir, readFile, writeFile, readdir, unlink, rename } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
const digest = b => createHash('sha256').update(b).digest('hex');
export function createStorage({endpoint}) {
  const file = p => join(endpoint,p);
  const read = async p => { try { const raw=await readFile(file(p)); return {raw,revision:digest(raw)}; } catch(e) { if(e.code==='ENOENT') return null; throw e; } };
  async function check(p,revision) { if (revision !== undefined && (await read(p))?.revision !== revision) throw Error('Dữ liệu đã thay đổi'); }
  return {
    read,
    async write(p,raw,{create=false,revision}={}) {
      const f=file(p); await mkdir(dirname(f),{recursive:true}); await check(p,revision);
      if(create) await writeFile(f,raw,{flag:'wx',mode:0o600});
      else { const tmp=f+'.'+randomUUID(); await writeFile(tmp,raw,{mode:0o600}); try { await rename(tmp,f); } finally { await unlink(tmp).catch(()=>{}); } }
    },
    async remove(p,revision) { await check(p,revision); try { await unlink(file(p)); } catch(e) { if(e.code!=='ENOENT') throw e; } },
    async list(prefix) { try { return (await readdir(file(prefix))).filter(x=>/^[a-f0-9]+\.enc$/.test(x)).map(x=>prefix+'/'+x).sort(); } catch(e){if(e.code==='ENOENT')return [];throw e;} }
  };
}
