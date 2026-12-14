import { lstat, readFile, mkdir, rename } from 'node:fs/promises';
import { dirname, resolve, relative, isAbsolute, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
const project=dirname(dirname(fileURLToPath(import.meta.url)));
const manifest=JSON.parse(await readFile(new URL('./obsolete-files.json',import.meta.url),'utf8'));
export async function cleanup(root=project,{apply=false,includeModified=false}={}){
  const report={apply,removed:[],candidates:[],modified:[],missing:[],skipped:[],quarantine:null};
  if(JSON.parse(await readFile(join(root,'package.json'),'utf8')).name!=='elink-internal')throw Error('Không đúng thư mục dự án eLink');
  const stamp=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID();
  const trash=join(root,'.upgrade-trash');
  for(const [path,hashes] of Object.entries(manifest)){
    // Chỉ cho phép danh sách cố định trong lib; không theo symbolic link/junction.
    if(!/^lib\/[a-z0-9_-]+\.mjs$/.test(path))throw Error('Manifest không an toàn');
    const target=resolve(root,path),rel=relative(root,target);if(isAbsolute(rel)||rel.startsWith('..'))throw Error('Đường dẫn ngoài dự án');
    try{const lib=await lstat(join(root,'lib'));if(lib.isSymbolicLink()||!lib.isDirectory()){report.skipped.push(path);continue;}const st=await lstat(target);if(!st.isFile()||st.isSymbolicLink()){report.skipped.push(path);continue;}}catch(e){if(e.code==='ENOENT'){report.missing.push(path);continue;}throw e;}
    const hash=createHash('sha256').update(await readFile(target)).digest('hex');
    if(!hashes.includes(hash)){report.modified.push(path);if(!includeModified)continue;}
    report.candidates.push(path);
    if(apply){await mkdir(trash,{recursive:true});const st=await lstat(trash);if(st.isSymbolicLink()||!st.isDirectory())throw Error('Thư mục cách ly không an toàn');const destination=join(trash,stamp,path);await mkdir(dirname(destination),{recursive:true});await rename(target,destination);report.removed.push(path);report.quarantine=join(trash,stamp);}
  }
  return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){try{const report=await cleanup(project,{apply:process.argv.includes('--apply'),includeModified:process.argv.includes('--include-modified')});console.log(JSON.stringify(report,null,2));console.log(report.apply?'Đã chuyển file lỗi thời vào thư mục cách ly (nếu có).':'Chỉ kiểm tra, chưa di chuyển file.');}catch(e){console.error(e.message);process.exitCode=1;}}
