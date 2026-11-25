import 'dotenv/config';
import {randomBytes} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import os from 'node:os';
import bcrypt from 'bcryptjs';
const url=new URL(process.env.MIGRATION_DATABASE_URL);url.pathname='/cdrd_kms_qa';
Object.assign(process.env,{DATABASE_URL:url.href,DB_NAME:'cdrd_kms_qa',NODE_ENV:'test',CLIENT_URL:'http://localhost:5174',UPLOAD_DIR:'./uploads/qa'});
const {prisma}=await import('../src/config/database.js');
const {login}=await import('../src/modules/auth/auth.service.js');
const {saveFile}=await import('../src/modules/attachments/storage.service.js');
const {default:app}=await import('../src/app.js');
const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
const base='http://127.0.0.1:'+server.address().port+'/api';
const results=[];
const marker='QA_PERF_'+randomBytes(5).toString('hex');
function percentile(values,p){return Math.round(values[Math.max(0,Math.ceil(values.length*p)-1)]*10)/10;}
async function measure(name,paths,cookie,count,concurrency){
  const durations=[],statuses={};let next=0;
  const rssBefore=process.memoryUsage().rss;const start=performance.now();
  await Promise.all(Array.from({length:concurrency},async()=>{
    while(next<count){
      const index=next++;const started=performance.now();
      try{
        const response=await fetch(base+paths[index%paths.length],{headers:{Cookie:cookie}});
        await response.arrayBuffer();statuses[response.status]=(statuses[response.status]||0)+1;
      }catch{statuses.networkError=(statuses.networkError||0)+1;}
      durations.push(performance.now()-started);
    }
  }));
  durations.sort((a,b)=>a-b);const elapsed=performance.now()-start;
  const row={name,requests:count,concurrency,statuses,p50Ms:percentile(durations,.5),p95Ms:percentile(durations,.95),
    maxMs:percentile(durations,1),requestsPerSecond:Math.round(count/(elapsed/1000)*10)/10,
    nodeRssBeforeMB:Math.round(rssBefore/1048576),nodeRssAfterMB:Math.round(process.memoryUsage().rss/1048576)};
  results.push(row);console.log(JSON.stringify(row));
}
try{
  const role=await prisma.role.findUnique({where:{name:'Super Admin'}});
  const designation=await prisma.designation.findUnique({where:{name:'Staff Officer I (SO I)'}});
  const wing=await prisma.wing.findFirst({where:{isActive:true}});
  const category=await prisma.category.findFirst({where:{isActive:true}});
  const type=await prisma.publicationType.findFirst();
  const password=randomBytes(20).toString('hex');
  const user=await prisma.user.create({data:{username:marker.toLowerCase(),name:'QA performance user',
    passwordHash:await bcrypt.hash(password,12),mustChangePassword:false,designationId:designation.id,
    wingId:wing.id,roles:{create:{roleId:role.id}}}});
  const cookie='token='+(await login(user.username,password)).token;
  await prisma.publication.createMany({data:Array.from({length:1000},(_,i)=>({
    title:marker+' publication '+i,abstract:'Synthetic research abstract for local performance checks.',
    year:2026,ownerId:user.id,wingId:wing.id,categoryId:category.id,typeId:type.id,status:'PUBLISHED',publishedAt:new Date()
  }))});
  const paper=await prisma.publication.findFirst({where:{ownerId:user.id}});
  const paths=['/publications?search='+marker+'&limit=20',
    '/publications?search='+marker+'&wingId='+wing.id+'&year=2026&limit=20&page=25',
    '/publications/library/'+paper.id,'/publications/mine?limit=20','/admin/activity?limit=20'];
  // Warm normal request paths once before recording the baseline.
  for(const path of paths)await(await fetch(base+path,{headers:{Cookie:cookie}})).arrayBuffer();
  await measure('Mixed read baseline',paths,cookie,100,1);
  await measure('Mixed reads with five workers',paths,cookie,150,5);
  await measure('Mixed reads with ten workers',paths,cookie,150,10);
  // Reuse the synthetic one-page PDF embedded in the library fixture.
  const source=await readFile('qa/library-checks.mjs','utf8');
  const encoded=source.match(/const pdf=Buffer.from\('([^']+)','base64'\)/)[1];
  const pdf=Buffer.from(encoded,'base64');
  const files=[];
  for(let i=0;i<6;i++){
    const storageKey=await saveFile(pdf);
    files.push(await prisma.attachment.create({data:{publicationId:paper.id,storageKey,fileName:'QA sample.pdf',mimeType:'application/pdf',size:pdf.length}}));
  }
  const previews=files.map(file=>'/attachments/'+file.id+'/preview');
  await measure('Cold different PDF previews',previews,cookie,6,6);
  await measure('Warm and retry PDF previews',previews,cookie,30,1);
  await measure('Cached PDF previews',previews,cookie,60,10);
  await measure('Read recovery after PDF load',paths,cookie,50,5);
}finally{
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await prisma.$disconnect();
  await writeFile('../docs/testing/performance-results.json',JSON.stringify({date:new Date().toISOString(),
    environment:{node:process.version,os:os.platform(),architecture:os.arch(),cpuCount:os.cpus().length},
    dataset:{addedPublications:1000,marker},
    scope:'Local HTTP baseline. Ten concurrent request workers are not ten measured human users. No agreed production target.',
    memoryScope:'Node process RSS includes client and server; excludes MySQL and Poppler child processes.',
    results},null,2));
}
process.exitCode=results.some(r=>Object.keys(r.statuses).some(s=>s!=='200'&&!(r.name==='Cold different PDF previews'&&s==='503')))?1:0;
