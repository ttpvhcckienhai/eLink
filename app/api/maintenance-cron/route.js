import {timingSafeEqual} from 'node:crypto';
import {compact,retention} from '../../../lib/compaction.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(req){
 const secret=process.env.CRON_SECRET||'';const expected=Buffer.from('Bearer '+secret),actual=Buffer.from(req.headers.get('authorization')||'');
 if(secret.length<32||expected.length!==actual.length||!timingSafeEqual(expected,actual))return new Response(null,{status:401,headers:{'Cache-Control':'no-store'}});
 if(process.env.AUTO_MAINTENANCE!=='1')return Response.json({enabled:false},{headers:{'Cache-Control':'no-store'}});
 try{const policy=await retention({apply:true,keepBackups:Number(process.env.KEEP_BACKUPS||10),visitDays:Number(process.env.KEEP_VISIT_DAYS||30)});const visits=await compact('visits',true);const audit=await compact('audit',true);return Response.json({policy,visits,audit},{headers:{'Cache-Control':'no-store'}});}catch{return Response.json({error:'Bảo trì chưa hoàn tất'},{status:500,headers:{'Cache-Control':'no-store'}});}
}
