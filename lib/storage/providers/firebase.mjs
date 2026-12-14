import { randomUUID, createHash } from 'node:crypto';
export async function createStorage({namespace,projectId,clientId,secretKey,database}) {
  const {initializeApp,getApps,cert}=await import('firebase-admin/app');
  const {getFirestore,FieldPath}=await import('firebase-admin/firestore');
  const name='elink-'+createHash('sha256').update(JSON.stringify([namespace,projectId,clientId,secretKey,database])).digest('hex').slice(0,32);
  const app=getApps().find(a=>a.name===name)||initializeApp({credential:cert({projectId:projectId,clientEmail:clientId,privateKey:secretKey.replace(/\\n/g,'\n')})},name);
  const databaseId=database;
  const db=databaseId==='(default)'?getFirestore(app):getFirestore(app,databaseId);
  const collection=group=>db.collection('elink_'+namespace+'_'+group);
  const ref=p=>{const [group,id]=p.split('/');return collection(group).doc(id);};
  return {
    async read(p){const s=await ref(p).get();if(!s.exists)return null;const d=s.data();return {raw:Buffer.from(d.payload),revision:d.revision};},
    async write(p,raw,{create=false,revision}={}){
      if(raw.length>900*1024)throw Error('Bản ghi vượt giới hạn an toàn Firestore (900 KiB); cần giảm kích thước hoặc dùng Provider khác');
      const r=ref(p),data={payload:Buffer.from(raw),revision:randomUUID()};
      if(create){await r.create(data);return;}
      if(revision===undefined){await r.set(data);return;}
      await db.runTransaction(async tx=>{const old=await tx.get(r);if(!old.exists||old.data().revision!==revision)throw Error('Dữ liệu đã thay đổi');tx.set(r,data);});
    },
    async remove(p,revision){const r=ref(p);if(revision===undefined){await r.delete();return;}await db.runTransaction(async tx=>{const old=await tx.get(r);if(!old.exists||old.data().revision!==revision)throw Error('Dữ liệu đã thay đổi');tx.delete(r);});},
    async list(group){const paths=[];let last;for(;;){let q=collection(group).orderBy(FieldPath.documentId()).select().limit(100);if(last)q=q.startAfter(last);const s=await q.get();paths.push(...s.docs.map(d=>group+'/'+d.id));if(s.size<100)break;last=s.docs.at(-1).id;}return paths;}
  };
}
