import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import AdmZip from 'adm-zip';

const url = new URL(process.env.MIGRATION_DATABASE_URL);
url.pathname = '/cdrd_kms_qa';
Object.assign(process.env, { DATABASE_URL:url.href, DB_NAME:'cdrd_kms_qa',
  NODE_ENV:'test', CLIENT_URL:'http://localhost:5174', UPLOAD_DIR:'./uploads/qa' });
const { prisma } = await import('../src/config/database.js');
const { login } = await import('../src/modules/auth/auth.service.js');
const { default:app } = await import('../src/app.js');
const server = app.listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
const base='http://127.0.0.1:'+server.address().port+'/api';
const results=[];
async function check(name, run) {
  try { await run(); results.push({check:name,status:'Pass'}); }
  catch(error) { results.push({check:name,status:'Fail',details:error.message}); }
}
async function request(path,{body,cookie,method=body?'POST':'GET'}={}) {
  return fetch(base+path,{method,headers:{
    ...(body && !(body instanceof FormData) && {'Content-Type':'application/json'}),
    ...(cookie && {Cookie:cookie})
  },...(body && {body:body instanceof FormData?body:JSON.stringify(body)})});
}
try {
  const designation=await prisma.designation.findUnique({where:{name:'Intern'}});
  const role=await prisma.role.findUnique({where:{name:'Intern'}});
  const wing=await prisma.wing.findFirst({where:{isActive:true}});
  const category=await prisma.category.findFirst({where:{isActive:true}});
  const type=await prisma.publicationType.findFirst();
  const password=randomBytes(20).toString('hex');
  const cookies=[];
  for(let n=0;n<2;n++) {
    const user=await prisma.user.create({data:{username:'qa_author_'+randomBytes(6).toString('hex'),
      name:'QA Author '+n,passwordHash:await bcrypt.hash(password,12),mustChangePassword:false,
      designationId:designation.id,wingId:wing.id,roles:{create:{roleId:role.id}}}});
    cookies.push('token='+(await login(user.username,password)).token);
  }
  const cookie=cookies[0];
  const body={title:'QA Draft '+Date.now(),abstract:'A sample research abstract for isolated testing.',
    year:2026,wingId:wing.id,categoryId:category.id,typeId:type.id,authors:['QA Author','Second Author']};
  let id;
  await check('Create draft',async()=>{
    const response=await request('/publications',{cookie,body});
    assert.equal(response.status,201); const data=await response.json();id=data.id;
    assert.equal(data.status,'DRAFT');assert.equal(data.authors.length,2);
  });
  for(const [name,patch] of [
    ['Blank title',{title:'   '}],['Invalid year',{year:1800}],
    ['Missing authors',{authors:[]}],['Unexpected field',{ownerId:999}],
    ['Invalid wing',{wingId:2147483647}]
  ]) await check(name,async()=>{
    const response=await request('/publications',{cookie,body:{...body,...patch}});
    assert.equal(response.status,name==='Invalid wing'?409:400);
  });
  await check('Edit and reload draft',async()=>{
    assert.equal((await request('/publications/'+id,{cookie,method:'PATCH',body:{title:'Updated QA title',authors:['Replacement Author']}})).status,200);
    const data=await(await request('/publications/'+id,{cookie})).json();
    assert.equal(data.title,'Updated QA title');assert.deepEqual(data.authors.map(a=>a.name),['Replacement Author']);
  });
  for(const [name,path,method,body] of [
    ['Read','/'+id,'GET'],['Edit','/'+id,'PATCH',{title:'Unauthorized change'}],
    ['Submit','/'+id+'/submit','POST',{}],['List attachments','/'+id+'/attachments','GET']
  ]) await check('Other author cannot '+name.toLowerCase(),async()=>{
    assert.equal((await request('/publications'+path,{cookie:cookies[1],method,body})).status,404);
  });
  async function upload(filename,bytes,who=cookie) {
    const form=new FormData();form.append('file',new Blob([bytes]),filename);
    return request('/publications/'+id+'/attachments',{cookie:who,body:form});
  }
  await check('Reject submission without document',async()=>{
    assert.equal((await request('/publications/'+id+'/submit',{cookie,body:{}})).status,400);
  });
  const png=await readFile('../client/src/assets/sidebar-logo.png');
  await check('Upload and read PNG',async()=>{
    const response=await upload('sample.png',png);assert.equal(response.status,201);
    const attachment=await response.json();
    const content=await request('/attachments/'+attachment.id+'/content',{cookie});
    assert.equal(content.status,200);assert.deepEqual(Buffer.from(await content.arrayBuffer()),png);
  });
  for(const link of ['https://youtu.be/dQw4w9WgXcQ','https://www.youtube.com/watch?v=dQw4w9WgXcQ','https://www.youtube.com/shorts/dQw4w9WgXcQ']) {
    await check('YouTube '+link,async()=>{
      const response=await request('/publications/'+id+'/attachments/youtube',{cookie,body:{url:link,title:'QA video'}});
      assert.equal(response.status,201);assert.equal((await response.json()).youtubeVideoId,'dQw4w9WgXcQ');
    });
  }
  for(const link of ['http://youtube.com/watch?v=dQw4w9WgXcQ','https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ','invalid']) {
    await check('Reject video '+link,async()=>{
      assert.equal((await request('/publications/'+id+'/attachments/youtube',{cookie,body:{url:link}})).status,400);
    });
  }
  await check('Images and videos do not replace document',async()=>{
    assert.equal((await request('/publications/'+id+'/submit',{cookie,body:{}})).status,400);
  });
  for(const [filename,bytes] of [
    ['fake.pdf',Buffer.from('not a PDF')],['script.exe',Buffer.from('MZ executable')],
    ['empty.pdf',Buffer.alloc(0)],['oversized.pdf',Buffer.alloc(26*1024*1024)]
  ]) await check('Reject '+filename,async()=>{
    assert.equal((await upload(filename,bytes)).status,filename==='oversized.pdf'?413:400);
  });
  await check('Other author cannot upload',async()=>{
    assert.equal((await upload('sample.png',png,cookies[1])).status,404);
  });
  const zip=new AdmZip();
  zip.addFile('[Content_Types].xml',Buffer.from('<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'));
  zip.addFile('word/document.xml',Buffer.from('<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>QA sample</w:t></w:r></w:p></w:body></w:document>'));
  await check('DOCX package accepted',async()=>assert.equal((await upload('sample.docx',zip.toBuffer())).status,201));
  await check('Submit exactly once',async()=>{
    const responses=await Promise.all([1,2].map(()=>request('/publications/'+id+'/submit',{cookie,body:{}})));
    assert.equal(responses.filter(r=>r.status===200).length,1);
    const history=await(await request('/publications/'+id+'/history',{cookie})).json();
    assert.equal(history.filter(e=>e.toStatus==='PENDING_REVIEW').length,1);
  });
  await check('Pending submission cannot be edited',async()=>{
    assert.equal((await request('/publications/'+id,{cookie,method:'PATCH',body:{title:'Blocked edit'}})).status,403);
    assert.equal((await upload('sample.png',png)).status,403);
  });
} finally {
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await prisma.$disconnect();
  await writeFile('../docs/testing/author-results.json',JSON.stringify({
    date:new Date().toISOString(),scope:'HTTP and isolated MySQL; browser and document rendering pending',results
  },null,2));
}
console.log(JSON.stringify(results,null,2));
process.exitCode=results.some(r=>r.status==='Fail')?1:0;
