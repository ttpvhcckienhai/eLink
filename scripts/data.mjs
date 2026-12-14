import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
const [command,...args]=process.argv.slice(2);
const envArg=args.find(a=>a.startsWith('--env='));
const envFile=envArg?.slice(6)||'.env.local';
try {
  if(envArg||existsSync(envFile))process.loadEnvFile(envFile);
  const {config,groups}=await import('../lib/storage/config.mjs');
  const cfg=config();
  for(const key of ['DATA_KEY','INDEX_KEY'])if(!/^[a-f0-9]{64}$/i.test(process.env[key]||''))throw Error('Thiếu hoặc sai định dạng '+key);
  if(process.env.DATA_KEY===process.env.INDEX_KEY)throw Error('DATA_KEY và INDEX_KEY phải khác nhau');
  const db=await import('../lib/storage/index.mjs');
  if(command==='doctor'||command==='info'){
    const counts={};for(const group of groups)counts[group]=(await db.listPaths(group)).length;
    console.log(JSON.stringify({provider:cfg.driver,namespace:cfg.namespace,readConnection:'ok',counts},null,2));
    console.log('Kiểm tra kết nối đọc thành công; chưa kiểm tra quyền ghi.');
  }else if(['export','import','verify'].includes(command)){
    const file=args.find(a=>a.startsWith('--file='))?.slice(7);if(!file)throw Error('Cần --file=đường_dẫn');
    const transfer=await import('../lib/storage/transfer.mjs');
    if(command==='export'){const out=await transfer.exportData();await writeFile(file,out,{flag:'wx',mode:0o600});console.log('Đã xuất gói mã hóa, không chứa phiên đăng nhập.');}
    else{const result=await transfer.importData(await readFile(file,'utf8'),{apply:command==='import'&&args.includes('--apply'),verify:command==='verify'});console.log(JSON.stringify(result,null,2));if(command==='verify'&&!result.ok)process.exitCode=1;}
  }else throw Error('Lệnh không hợp lệ');
}catch(e){console.error('Không hoàn tất:',e.message);process.exitCode=1;}
