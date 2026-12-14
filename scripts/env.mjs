import { readFile, writeFile, lstat, rename, unlink } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { randomUUID } from 'node:crypto';
import { resolve, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { aliases, config, publicConfig } from '../lib/storage/config.mjs';

export function migrationPlan(text) {
  const env = parseEnv(text);
  const cfg = config(env);
  const values = { STORAGE_DRIVER:cfg.driver, STORAGE_CONFIG_STYLE:'provider', STORAGE_NAMESPACE:cfg.namespace };
  const fields = {STORAGE_ENDPOINT:cfg.endpoint,STORAGE_PROJECT_ID:cfg.projectId,STORAGE_CLIENT_ID:cfg.clientId,STORAGE_SECRET_KEY:cfg.secretKey,STORAGE_DATABASE:cfg.database};
  for (const [key, native] of Object.entries(aliases[cfg.driver])) {
    if (fields[key]) values[native] = fields[key];
  }
  if (cfg.driver==='blob') values.BLOB_AUTH_MODE=cfg.authMode;
  const conflicts = Object.entries(values).filter(([k,v])=>env[k]?.trim() && env[k].trim()!==v).map(([k])=>k);
  if (conflicts.length) throw Error('Cần xử lý biến đang xung đột: '+conflicts.join(', '));
  const additions = Object.entries(values).filter(([k]) => !env[k]?.trim());
  // Refuse ambiguous blank definitions rather than duplicate keys or rewrite multiline secrets.
  const blanks = additions.filter(([k]) => Object.hasOwn(env,k)).map(([k])=>k);
  if (blanks.length) throw Error('Điền hoặc bỏ dòng trống trước khi chuyển đổi: '+blanks.join(', '));
  const lines = additions.map(([k,v])=>{
    // Node dotenv accepts quoted multiline values; reject unsupported quote combinations.
    const quote = !v.includes("'") ? "'" : !v.includes('"') ? '"' : null;
    if (!quote) throw Error('Cần chuyển thủ công biến '+k);
    return `${k}=${quote}${v}${quote}`;
  });
  const output = lines.length ? text.trimEnd()+'\n\n# eLink v1.7 - cấu hình riêng theo nhà cung cấp (giữ biến cũ để tương thích)\n'+lines.join('\n')+'\n' : text;
  const next = config(parseEnv(output));
  if (JSON.stringify(cfg)!==JSON.stringify(next)) throw Error('Cấu hình sau chuyển đổi không tương đương');
  return { output, keys:additions.map(([k])=>k), info:publicConfig(cfg) };
}
export async function migrateFile(file,{apply=false}={}) {
  const target=resolve(file);
  if (!/^\.env(?:\.[a-zA-Z0-9_-]+)*$/.test(basename(target)) || basename(target)==='.env.example') throw Error('Chỉ xử lý file .env thực tế');
  const stat=await lstat(target); if(!stat.isFile()||stat.isSymbolicLink())throw Error('File môi trường không hợp lệ');
  const original=await readFile(target,'utf8');
  const plan=migrationPlan(original);
  let backup;
  if(apply&&plan.keys.length){
    const id=randomUUID(); backup=target+'.backup-'+id;
    const temp=target+'.tmp-'+id;
    await writeFile(backup,original,{flag:'wx',mode:0o600});
    try { await writeFile(temp,plan.output,{flag:'wx',mode:0o600}); if(await readFile(target,'utf8')!==original)throw Error('File đã thay đổi trong lúc xử lý'); await rename(temp,target); } finally { await unlink(temp).catch(()=>{}); }
  }
  return { ...plan.info, keys:plan.keys, applied:Boolean(backup), ...(backup?{backup:basename(backup)}:{}) };
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try {
    const [command,...args]=process.argv.slice(2);
    const file=args.find(a=>a.startsWith('--env='))?.slice(6)||'.env.local';
    if(command==='check'){
      const env=parseEnv(await readFile(file,'utf8'));
      console.log(JSON.stringify(publicConfig(config(env)),null,2));
      console.log('Cấu hình lưu trữ hợp lệ (chưa kiểm tra kết nối).');
    } else if(command==='migrate') console.log(JSON.stringify(await migrateFile(file,{apply:args.includes('--apply')}),null,2));
    else throw Error('Lệnh không hợp lệ');
  } catch(e) { console.error('Không hoàn tất. Kiểm tra tên biến, định dạng và quyền truy cập file.'); process.exitCode=1; }
}
