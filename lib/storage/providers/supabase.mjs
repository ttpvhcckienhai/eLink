import { randomUUID } from 'node:crypto';
// PostgREST phía máy chủ, BYTEA nguyên bản tại PostgreSQL; không cần SDK Supabase.
export function createStorage({namespace,endpoint,secretKey}, transport=fetch) {
  const base=new URL('/rest/v1/elink_records',endpoint);
  const key=secretKey;
  async function request(method,params={},body,prefer){
    const url=new URL(base);for(const [k,v] of Object.entries(method==='POST'?params:{namespace:'eq.'+namespace,...params}))url.searchParams.set(k,v);
    const headers={apikey:key,'Content-Type':'application/json',...(key.startsWith('eyJ')?{Authorization:'Bearer '+key}:{}),...(prefer?{Prefer:prefer}:{})};
    const r=await transport(url,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
    if(!r.ok)throw Error('Supabase: yêu cầu thất bại (HTTP '+r.status+')');
    const text=await r.text();return text?JSON.parse(text):null;
  }
  const where=p=>({path:'eq.'+p});
  return {
    async read(p){const rows=await request('GET',{...where(p),select:'payload,revision',limit:'1'});if(!rows.length)return null;const {payload,revision}=rows[0];if(typeof payload!=='string'||!/^\\x(?:[0-9a-f]{2})+$/i.test(payload))throw Error('BYTEA không hợp lệ');return {raw:Buffer.from(payload.slice(2),'hex'),revision};},
    async write(p,raw,{create=false,revision}={}){
      const data={namespace,path:p,payload:'\\x'+Buffer.from(raw).toString('hex'),revision:randomUUID()};
      if(revision!==undefined){const rows=await request('PATCH',{...where(p),revision:'eq.'+revision},data,'return=representation');if(rows.length!==1)throw Error('Dữ liệu đã thay đổi');return;}
      await request('POST',{on_conflict:'namespace,path'},data,create?'return=minimal':'resolution=merge-duplicates,return=minimal');
    },
    async remove(p,revision){const rows=await request('DELETE',{...where(p),...(revision===undefined?{}:{revision:'eq.'+revision})},undefined,'return=representation');if(revision!==undefined&&rows.length!==1)throw Error('Dữ liệu đã thay đổi');},
    async list(group){const paths=[];let last;for(;;){const params={select:'path',path:'like.'+group+'/*',order:'path.asc',limit:'100'};if(last){delete params.path;params.and=`(path.like.${group}/*,path.gt.${last})`;}const rows=await request('GET',params);paths.push(...rows.map(r=>r.path));if(rows.length<100)break;last=rows.at(-1).path;}return paths;}
  };
}
