import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtemp,rm,mkdir,writeFile,readFile,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {config,safePath} from '../lib/storage/config.mjs';
import {createStorage as supabase} from '../lib/storage/providers/supabase.mjs';
import {cleanup} from '../scripts/cleanup.mjs';
import * as db from '../lib/storage/index.mjs';
import {exportData,importData,validateBundle} from '../lib/storage/transfer.mjs';
test('chỉ kiểm tra provider đang dùng, chặn cấu hình sai',()=>{
 assert.equal(config({STORAGE_DRIVER:'local',FIREBASE_PRIVATE_KEY:'invalid'}).driver,'local');
 assert.equal(config({STORAGE_DRIVER:'blob',BLOB_STORE_ID:'store'}).driver,'blob');
 assert.throws(()=>config({STORAGE_DRIVER:'unknown'}));assert.throws(()=>config({STORAGE_DRIVER:'firebase'}));assert.throws(()=>config({STORAGE_DRIVER:'local',VERCEL:'1'}));
 assert.equal(config({STORAGE_DRIVER:'firebase',FIREBASE_PROJECT_ID:'p',FIREBASE_CLIENT_EMAIL:'a',FIREBASE_PRIVATE_KEY:'b'}).driver,'firebase');
 assert.equal(config({STORAGE_DRIVER:'supabase',SUPABASE_URL:'https://example.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_example'}).driver,'supabase');
 assert.throws(()=>config({STORAGE_DRIVER:'supabase',SUPABASE_URL:'http://example.com',SUPABASE_SECRET_KEY:'sb_secret_x'}));assert.throws(()=>safePath('../.env'));
});
test('Supabase adapter: REST giả lập, bytea, namespace, CAS và xung đột',async()=>{
 process.env.SUPABASE_URL='https://example.supabase.co';process.env.SUPABASE_SECRET_KEY='sb_secret_example';const rows=new Map();
 const transport=async(url,options)=>{assert.equal(options.headers.apikey,'sb_secret_example');assert.equal(options.headers.Authorization,undefined);const q=url.searchParams;const p=q.get('path')?.slice(3);const reply=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'Content-Type':'application/json'}});if(options.method==='POST'){const d=JSON.parse(options.body);assert.equal(d.namespace,'elink');if(rows.has(d.path)&&!options.headers.Prefer.includes('merge'))return reply({},409);rows.set(d.path,d);return new Response(null,{status:201});}assert.equal(q.get('namespace'),'eq.elink');if(options.method==='GET'){if(q.get('select')==='path')return reply([...rows.values()].map(r=>({path:r.path})));return reply(rows.has(p)?[rows.get(p)]:[]);}const row=rows.get(p);if(!row||(q.has('revision')&&q.get('revision')!=='eq.'+row.revision))return reply([]);if(options.method==='PATCH'){rows.set(p,JSON.parse(options.body));return reply([rows.get(p)]);}rows.delete(p);return reply([row]);};
 // PostgREST return=minimal returns 201 with empty body.
 const s=supabase(config({STORAGE_DRIVER:'supabase',SUPABASE_URL:process.env.SUPABASE_URL,SUPABASE_SECRET_KEY:process.env.SUPABASE_SECRET_KEY}),transport),p='links/ab.enc',raw=Buffer.from([0,255,128]);await s.write(p,raw,{create:true});assert.deepEqual((await s.read(p)).raw,raw);await assert.rejects(s.write(p,raw,{create:true}));const rev=(await s.read(p)).revision;await s.write(p,Buffer.from('new'),{revision:rev});await assert.rejects(s.write(p,raw,{revision:rev}));assert.deepEqual(await s.list('links'),[p]);await assert.rejects(s.remove(p,rev));await s.remove(p,(await s.read(p)).revision);assert.equal(await s.read(p),null);
});
test('xuất nhập mã hóa offline, không phiên đăng nhập, không ghi đè',async()=>{
 const root=await mkdtemp(join(tmpdir(),'elink-transfer-'));process.env.STORAGE_DRIVER='local';process.env.DATA_KEY=randomBytes(32).toString('hex');process.env.INDEX_KEY=randomBytes(32).toString('hex');
 try{process.env.LOCAL_DATA_DIR=join(root,'source');await db.write('links/aa.enc',{title:'A'},true);await db.write('sessions/bb.enc',{expires:1},true);const bundle=await exportData();assert.equal(validateBundle(bundle).length,1);const corrupted=JSON.parse(bundle);corrupted.payload+=' ';assert.throws(()=>validateBundle(JSON.stringify(corrupted)));process.env.LOCAL_DATA_DIR=join(root,'dest');assert.equal((await importData(bundle)).missing,1);assert.equal(await db.read('links/aa.enc'),null);assert.equal((await importData(bundle,{apply:true})).created,1);assert.equal((await importData(bundle,{verify:true})).ok,true);assert.equal((await importData(bundle,{apply:true})).created,0);await db.write('links/aa.enc',{title:'B'});await assert.rejects(importData(bundle,{apply:true}));assert.deepEqual(await db.read('links/aa.enc'),{title:'B'});}finally{await rm(root,{recursive:true,force:true});}
});
test('dọn file cũ: preview, giữ file đã sửa, cách ly khi xác nhận, bảo vệ dữ liệu',async()=>{
 const root=await mkdtemp(join(tmpdir(),'elink-clean-'));try{await mkdir(join(root,'lib'));await writeFile(join(root,'package.json'),JSON.stringify({name:'elink-internal'}));await writeFile(join(root,'lib/storage.mjs'),'custom');await writeFile(join(root,'.env.local'),'secret');await writeFile(join(root,'lib/custom.mjs'),'keep');assert.deepEqual((await cleanup(root)).modified,['lib/storage.mjs']);assert.equal((await cleanup(root,{apply:true})).removed.length,0);const preview=await cleanup(root,{includeModified:true});assert.equal(preview.candidates.length,1);assert.equal(await readFile(join(root,'lib/storage.mjs'),'utf8'),'custom');const result=await cleanup(root,{apply:true,includeModified:true});assert.deepEqual(result.removed,['lib/storage.mjs']);assert.equal(await readFile(join(result.quarantine,'lib/storage.mjs'),'utf8'),'custom');assert.equal(await readFile(join(root,'.env.local'),'utf8'),'secret');assert.equal(await readFile(join(root,'lib/custom.mjs'),'utf8'),'keep');if(process.platform!=='win32'){await symlink(join(root,'.env.local'),join(root,'lib/storage.mjs'));assert.deepEqual((await cleanup(root,{apply:true,includeModified:true})).skipped,['lib/storage.mjs']);} }finally{await rm(root,{recursive:true,force:true});}
});
