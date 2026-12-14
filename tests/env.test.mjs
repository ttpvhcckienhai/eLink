import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { config, publicConfig } from '../lib/storage/config.mjs';
import { migrationPlan, migrateFile } from '../scripts/env.mjs';

test('Cấu hình chuẩn, alias theo driver, ưu tiên biến mới',()=>{
 const c=config({STORAGE_DRIVER:'supabase',STORAGE_ENDPOINT:'https://new.supabase.co',STORAGE_SECRET_KEY:'sb_secret_new',SUPABASE_URL:'https://old.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_old',FIREBASE_PROJECT_ID:'ignored'});
 assert.equal(c.endpoint,'https://new.supabase.co');assert.equal(c.secretKey,'sb_secret_new');assert.equal(c.projectId,'');assert.equal(c.authMode,'secret-key');assert.ok(!JSON.stringify(publicConfig(c)).includes('sb_secret'));
 assert.equal(config({STORAGE_DRIVER:'blob',BLOB_STORE_ID:'store_old'}).authMode,'oidc');
 assert.equal(config({STORAGE_DRIVER:'blob',STORAGE_SECRET_KEY:'token'}).authMode,'token');
 assert.equal(config({STORAGE_DRIVER:'firebase',STORAGE_PROJECT_ID:'project',STORAGE_CLIENT_ID:'client',STORAGE_SECRET_KEY:'key'}).database,'(default)');
 assert.throws(()=>config({STORAGE_DRIVER:'firebase',STORAGE_AUTH_MODE:'token',STORAGE_PROJECT_ID:'p',STORAGE_CLIENT_ID:'c',STORAGE_SECRET_KEY:'key'}));
 assert.throws(()=>config({STORAGE_DRIVER:'supabase',STORAGE_ENDPOINT:'https://x.supabase.co',STORAGE_SECRET_KEY:'sb_publishable_x'}));
 assert.throws(()=>config({STORAGE_DRIVER:'supabase',STORAGE_ENDPOINT:'https://x.supabase.co',STORAGE_SECRET_KEY:'eyJhbGciOiJIUzI1NiJ9.'+Buffer.from('{"role":"anon"}').toString('base64url')+'.sig'}));
});
test('Chuyển đổi file giữ chú thích, multiline key, sao lưu, preview và idempotent',async()=>{
 const original='# ghi chú\nSTORAGE_DRIVER=firebase\nSTORAGE_PROJECT_ID=project\nSTORAGE_CLIENT_ID=client\nSTORAGE_SECRET_KEY="-----BEGIN PRIVATE KEY-----\nexample\n-----END PRIVATE KEY-----\n"\nDATA_KEY=keep\n';
 const plan=migrationPlan(original); assert.deepEqual(config(parseEnv(plan.output)),config(parseEnv(original)));assert.ok(plan.output.startsWith(original));assert.equal(migrationPlan(plan.output).keys.length,0);
 const root=await mkdtemp(join(tmpdir(),'elink-env-'));const file=join(root,'.env.local');
 try{await writeFile(file,original);const preview=await migrateFile(file);assert.equal(preview.applied,false);assert.equal(await readFile(file,'utf8'),original);assert.ok(!JSON.stringify(preview).includes('PRIVATE KEY'));const done=await migrateFile(file,{apply:true});assert.equal(done.applied,true);assert.equal(await readFile(join(root,done.backup),'utf8'),original);assert.equal(parseEnv(await readFile(file,'utf8')).DATA_KEY,'keep');assert.equal((await migrateFile(file,{apply:true})).applied,false);assert.throws(()=>migrationPlan(original+'FIREBASE_PRIVATE_KEY=\n'));}finally{await rm(root,{recursive:true,force:true});}
});

test('Biến riêng từng provider không trộn khóa cũ; auto giữ cấu hình v1.6',()=>{
 const old={STORAGE_DRIVER:'supabase',STORAGE_ENDPOINT:'https://old.supabase.co',STORAGE_SECRET_KEY:'sb_secret_old',STORAGE_AUTH_MODE:'secret-key',SUPABASE_URL:'https://new.supabase.co',SUPABASE_SECRET_KEY:'sb_secret_new'};
 assert.equal(config(old).endpoint,'https://old.supabase.co');
 assert.equal(config({...old,STORAGE_CONFIG_STYLE:'provider'}).endpoint,'https://new.supabase.co');
 assert.equal(config({...old,STORAGE_CONFIG_STYLE:'provider'}).secretKey,'sb_secret_new');
 assert.throws(()=>config({...old,STORAGE_CONFIG_STYLE:'provider',SUPABASE_SECRET_KEY:''}));
 assert.equal(config({...old,STORAGE_CONFIG_STYLE:'provider',STORAGE_DRIVER:'blob',BLOB_STORE_ID:'store_test'}).authMode,'oidc');
 assert.equal(config({...old,STORAGE_CONFIG_STYLE:'provider',STORAGE_DRIVER:'firebase',FIREBASE_PROJECT_ID:'p',FIREBASE_CLIENT_EMAIL:'c',FIREBASE_PRIVATE_KEY:'pem'}).secretKey,'pem');
});
