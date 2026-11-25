import 'dotenv/config';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
const url=new URL(process.env.MIGRATION_DATABASE_URL);url.pathname='/cdrd_kms_qa';
Object.assign(process.env,{DATABASE_URL:url.href,DB_NAME:'cdrd_kms_qa',NODE_ENV:'test',CLIENT_URL:'http://localhost:5174',UPLOAD_DIR:'./uploads/qa'});
const {prisma}=await import('../src/config/database.js');
const {login}=await import('../src/modules/auth/auth.service.js');
const {default:app}=await import('../src/app.js');
const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
const base='http://127.0.0.1:'+server.address().port+'/api';
const results=[];
async function check(name,run){try{await run();results.push({check:name,status:'Pass'});}catch(error){results.push({check:name,status:'Fail',details:error.message});}}
async function request(path,{cookie,body,method=body?'POST':'GET',headers={}}={}){
  return fetch(base+path,{method,headers:{...(cookie&&{Cookie:cookie}),...(body&&{'Content-Type':'application/json'}),...headers},...(body&&{body:typeof body==='string'?body:JSON.stringify(body)})});
}
try{
  const designation=await prisma.designation.findUnique({where:{name:'Intern'}});
  const role=await prisma.role.findUnique({where:{name:'Intern'}});
  const wing=await prisma.wing.findFirst({where:{isActive:true}});
  const category=await prisma.category.findFirst({where:{isActive:true}});
  const type=await prisma.publicationType.findFirst();
  const password=randomBytes(20).toString('hex');
  const user=await prisma.user.create({data:{username:'qa_security_'+randomBytes(5).toString('hex'),name:'QA Security',
    designationId:designation.id,wingId:wing.id,passwordHash:await bcrypt.hash(password,12),mustChangePassword:false,roles:{create:{roleId:role.id}}}});
  const cookie='token='+(await login(user.username,password)).token;
  const data={title:'QA Security Paper',abstract:'Sample abstract for security checks.',year:2026,wingId:wing.id,
    categoryId:category.id,typeId:type.id,authors:['QA Author']};
  const draft=await(await request('/publications',{cookie,body:data})).json();
  await check('Forged token rejected',async()=>{
    const token=jwt.sign({id:user.id,roles:['Super Admin']},randomBytes(32).toString('hex'));
    assert.equal((await request('/admin/users',{cookie:'token='+token})).status,401);
  });
  await check('Malformed token rejected',async()=>assert.equal((await request('/auth/me',{cookie:'token=malformed'})).status,401));
  await check('Profile does not expose credential fields',async()=>{
    const response=await request('/auth/me',{cookie});const body=await response.text();
    assert.equal(response.status,200);assert(!/passwordHash|passwordVersion|sessionVersion|JWT_SECRET/.test(body));
  });
  await check('Malformed JSON returns safe error',async()=>{
    const response=await request('/publications',{cookie,body:'{"title":'});
    assert.equal(response.status,400);assert.deepEqual(Object.keys(await response.json()),['message']);
  });
  await check('Oversized JSON is rejected',async()=>assert.equal((await request('/publications',{cookie,body:{...data,abstract:'a'.repeat(150000)}})).status,413));
  await check('Client cannot set status or owner',async()=>{
    const response=await request('/publications/'+draft.id,{cookie,method:'PATCH',body:{status:'PUBLISHED',ownerId:1}});
    assert.equal(response.status,400);
    const row=await prisma.publication.findUnique({where:{id:draft.id}});
    assert.equal(row.ownerId,user.id);assert.equal(row.status,'DRAFT');
  });
  for(const id of ['abc','-1','0','2147483648','999999999999999999999999']){
    await check('Invalid draft ID '+id,async()=>{
      const response=await request('/publications/'+id,{cookie});
      assert([400,404].includes(response.status),'Unexpected HTTP '+response.status);
    });
  }
  await check('SQL-like search cannot widen results',async()=>{
    const response=await request('/publications?search='+encodeURIComponent("' OR 1=1 --"),{cookie});
    assert.equal(response.status,200);assert.equal((await response.json()).total,0);
  });
  await check('Markup stays plain JSON text',async()=>{
    const title='<script>QA_SAMPLE_ONLY</script>';
    const response=await request('/publications',{cookie,body:{...data,title}});
    assert.equal(response.status,201);assert.match(response.headers.get('content-type'),/application\/json/);
    assert.equal((await response.json()).title,title);
  });
  await check('Failed draft insert leaves no author or audit rows',async()=>{
    const before=await prisma.$transaction([prisma.publication.count(),prisma.publicationAuthor.count(),prisma.auditEvent.count()]);
    const response=await request('/publications',{cookie,body:{...data,categoryId:2147483647}});
    assert.equal(response.status,409);
    assert.deepEqual(await prisma.$transaction([prisma.publication.count(),prisma.publicationAuthor.count(),prisma.auditEvent.count()]),before);
    const text=await response.text();assert(!/Prisma|password|SELECT|INSERT|stack/.test(text));
  });
  await check('Anonymous write cannot create record',async()=>{
    const before=await prisma.publication.count();
    assert.equal((await request('/publications',{body:data})).status,401);
    assert.equal(await prisma.publication.count(),before);
  });
  await check('Untrusted origin is not allowed by CORS',async()=>{
    const response=await request('/auth/me',{method:'OPTIONS',headers:{Origin:'https://untrusted.example','Access-Control-Request-Method':'GET'}});
    assert.notEqual(response.headers.get('access-control-allow-origin'),'https://untrusted.example');
    assert.notEqual(response.headers.get('access-control-allow-origin'),'*');
  });
  await check('File traversal key rejected',async()=>{
    const {readStoredFile}=await import('../src/modules/attachments/storage.service.js');
    await assert.rejects(async()=>readStoredFile('../../.env'),/Invalid storage key/);
  });
  await check('Response has basic security headers',async()=>{
    const response=await request('/health');assert.equal(response.headers.get('x-content-type-options'),'nosniff');
    assert.equal(response.headers.get('x-frame-options'),'SAMEORIGIN');
    assert.equal(response.headers.get('x-powered-by'),null);
  });
}finally{
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await prisma.$disconnect();
  await writeFile('../docs/testing/security-results.json',JSON.stringify({date:new Date().toISOString(),
    scope:'Targeted HTTP and database regression checks; not a penetration-test certification',results},null,2));
}
console.log(JSON.stringify(results,null,2));process.exitCode=results.some(r=>r.status==='Fail')?1:0;
