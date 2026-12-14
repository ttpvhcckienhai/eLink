export async function createStorage({authMode,projectId,secretKey}) {
  const sdk=await import('@vercel/blob');
  // OIDC sử dụng biến do Vercel cấp; không ghi đè token do nền tảng quản lý.
  if(authMode==='oidc' && process.env.BLOB_STORE_ID && process.env.BLOB_STORE_ID!==projectId) throw Error('STORAGE_PROJECT_ID khác BLOB_STORE_ID');
  if(authMode==='oidc' && process.env.BLOB_READ_WRITE_TOKEN) throw Error('Chế độ oidc không dùng BLOB_READ_WRITE_TOKEN; chọn token hoặc bỏ token cũ');
  const auth=authMode==='token'?{token:secretKey}:{storeId:projectId};
  // Giữ nguyên pathname của v1.0-v1.4; namespace chỉ áp dụng cho database.
  const read=async p=>{const r=await sdk.get(p,{...auth,access:'private',useCache:false});if(!r)return null;if(r.statusCode!==200)throw Error('Không đọc được Blob');return {raw:Buffer.from(await new Response(r.stream).arrayBuffer()),revision:r.blob.etag,url:r.blob.url};};
  return {read,
    async write(p,raw,{create=false,revision}={}) { await sdk.put(p,raw,{...auth,access:'private',addRandomSuffix:false,allowOverwrite:!create,contentType:'application/octet-stream',...(revision===undefined?{}:{ifMatch:revision})}); },
    async remove(p,revision) {const r=await read(p);if(!r)return;if(revision!==undefined&&r.revision!==revision)throw Error('Dữ liệu đã thay đổi');if(!r.revision)throw Error('Thiếu ETag');await sdk.del(r.url,{...auth,ifMatch:r.revision});},
    async list(prefix){let cursor,paths=[];do{const r=await sdk.list({...auth,prefix:prefix+'/',cursor,limit:100});paths.push(...r.blobs.map(x=>x.pathname).filter(x=>/^[a-z]+\/[a-f0-9]+\.enc$/.test(x)));cursor=r.hasMore?r.cursor:undefined;}while(cursor);return paths.sort();}
  };
}
