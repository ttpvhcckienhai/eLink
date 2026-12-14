import { index } from './security.mjs';
import * as db from './storage/index.mjs';
const groups={visits:'visitpacks',audit:'auditpacks'};
const day=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,10);
const period=(group,v)=>group==='visits'?v.day:v.at?.slice(0,7);
// Raw first, packs second; deduplicate original object identity even after interrupted cleanup.
export async function eventEntries(group){
 const packGroup=groups[group];if(!packGroup)throw Error('Invalid group');
 const raw=await db.scanEntries(group),packs=await db.scan(packGroup),map=new Map();
 for(const row of raw)map.set(row.path,row.value);
 for(const pack of packs)for(const row of pack.rows)map.set(row.path,row.value);
 return [...map].map(([path,value])=>({path,value}));
}
export async function compact(group,apply=false,cursor=''){
 const packGroup=groups[group];if(!packGroup||typeof apply!=='boolean'||typeof cursor!=='string'||cursor.length>200)throw Error('Invalid group');
 // Only immutable original events. Bounded batch, grouped by calendar period.
 const pending=(await db.listPaths(group)).filter(p=>p>cursor);const paths=pending.slice(0,100),buckets=new Map();
 for(const path of paths){const value=await db.read(path);if(!value)continue;const p=period(group,value);if(!/^\d{4}-\d{2}(-\d{2})?$/.test(p||''))continue;const bucket=buckets.get(p)||[];bucket.push({path,value});buckets.set(p,bucket);}
 const result={checked:paths.length,packed:0,removed:0,skipped:0,apply,next:pending.length>100?paths.at(-1):null};
 for(const [p,rows] of buckets){if(rows.length<2)continue;const target=`${packGroup}/${index(group+':'+p+':'+rows.map(r=>r.path).join(','))}.enc`;const pack={period:p,rows};
 if(!apply){result.packed+=rows.length;continue;}
 try{await db.write(target,pack,true);}catch{ /* An identical batch may have been created already. Verify before cleanup. */ }
 const stored=await db.read(target);if(JSON.stringify(stored)!==JSON.stringify(pack)){result.skipped+=rows.length;continue;}
 result.packed+=rows.length;for(const row of rows){try{await db.remove(row.path);result.removed++;}catch{result.skipped++;}}
 }
 return result;
}
// Explicit retention: immutable archives and backups only; never remove links/users/audit.
export async function retention({apply=false,keepBackups=10,visitDays=30}={}){
 if(typeof apply!=='boolean'||!Number.isInteger(keepBackups)||keepBackups<1||keepBackups>100||!Number.isInteger(visitDays)||visitDays<7||visitDays>365)throw Error('Invalid retention');
 const cutoff=new Date(Date.parse(day()+'T00:00:00Z')-(visitDays-1)*86400000).toISOString().slice(0,10);
 const backups=(await db.scanEntries('backups')).sort((a,b)=>b.value.at.localeCompare(a.value.at)||b.path.localeCompare(a.path));
 const visits=await db.scanEntries('visits'),packs=await db.scanEntries('visitpacks');
 const candidates=[...backups.slice(keepBackups),...visits.filter(r=>r.value.day<cutoff),...packs.filter(r=>r.value.rows.length&&r.value.rows.every(x=>x.value.day<cutoff))].slice(0,100);
 let removed=0,skipped=0;for(const row of candidates){if(!apply)continue;try{await db.remove(row.path);removed++;}catch{skipped++;}}
 return {apply,candidates:candidates.length,removed,skipped,cutoff};
}
