import 'dotenv/config';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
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
async function check(name,run) {
  try{await run();results.push({check:name,status:'Pass'});}
  catch(error){results.push({check:name,status:'Fail',details:error.message});}
}
async function request(path,user,body,method=body?'PUT':'GET'){
  return fetch(base+path,{method,headers:{...(user&&{Cookie:user.cookie}),...(body&&{'Content-Type':'application/json'})},...(body&&{body:JSON.stringify(body)})});
}
try {
  const wings=await prisma.wing.findMany({where:{isActive:true},take:2});
  const categories=await prisma.category.findMany({where:{isActive:true},take:2});
  const types=await prisma.publicationType.findMany({take:2});
  const marker='QALIB'+randomBytes(5).toString('hex');
  async function account(roleName,wingId){
    const designation=await prisma.designation.findUnique({where:{name:roleName==='Super Admin'?'Staff Officer I (SO I)':roleName}});
    const role=await prisma.role.findUnique({where:{name:roleName}});
    const password=randomBytes(20).toString('hex');
    const user=await prisma.user.create({data:{name:'QA Library '+roleName,username:'qa_lib_'+randomBytes(6).toString('hex'),
      designationId:designation.id,wingId,passwordHash:await bcrypt.hash(password,12),mustChangePassword:false,roles:{create:{roleId:role.id}}}});
    return {...user,cookie:'token='+(await login(user.username,password)).token};
  }
  const owner=await account('Intern',wings[0].id);
  const reader=await account('Intern',wings[0].id);
  const other=await account('Intern',wings[1].id);
  const admin=await account('Super Admin',null);
  async function paper(fields={}){
    return prisma.publication.create({data:{title:marker+' title',abstract:marker+' abstract keyword',
      year:2026,ownerId:owner.id,wingId:wings[0].id,categoryId:categories[0].id,typeId:types[0].id,
      status:'PUBLISHED',publishedAt:new Date(),authors:{create:{name:marker+' Author'}},...fields}});
  }
  const shown=await paper();
  const variant=await paper({title:marker+' alternate',wingId:wings[1].id,categoryId:categories[1].id,typeId:types[1].id,year:2025});
  const states=[];
  for(const status of ['DRAFT','PENDING_REVIEW','CHANGES_REQUESTED','APPROVED','REJECTED']) states.push(await paper({status}));
  async function list(query='',user=reader){
    const response=await request('/publications?search='+marker+query,user);assert.equal(response.status,200);return response.json();
  }
  await check('Library contains published work only',async()=>{
    const data=await list();assert.equal(data.total,2);assert(data.publications.every(p=>[shown.id,variant.id].includes(p.id)));
    for(const paper of states)assert.equal((await request('/publications/library/'+paper.id,reader)).status,404);
  });
  for(const [label,query] of [
    ['Author','&author='+marker+'%20Author'],['Wing','&wingId='+wings[0].id],
    ['Category','&categoryId='+categories[0].id],['Type','&typeId='+types[0].id],
    ['Year','&year=2026'],['Combined','&wingId='+wings[0].id+'&categoryId='+categories[0].id+'&year=2026']
  ])await check(label+' filter',async()=>{
    const data=await list(query);assert.equal(data.total,label==='Author'?2:1);
  });
  await check('Title and abstract search',async()=>{
    for(const query of [marker+' title',marker+' abstract']){
      const response=await request('/publications?search='+encodeURIComponent(query),reader);
      assert.equal(response.status,200);assert((await response.json()).total>0);
    }
  });
  await check('Empty search results',async()=>assert.equal((await list('&author=nonexistent_author')).total,0));
  await check('Stable pagination without duplicate rows',async()=>{
    const first=await list('&limit=1&page=1'),second=await list('&limit=1&page=2');
    assert.equal(first.totalPages,2);assert.equal(first.publications.length,1);assert.notEqual(first.publications[0].id,second.publications[0].id);
  });
  await check('Details include authors and abstract',async()=>{
    const response=await request('/publications/library/'+shown.id,reader);const data=await response.json();
    assert.equal(response.status,200);assert.equal(data.authors[0].name,marker+' Author');assert.equal(data.abstract,shown.abstract);
  });
  for(const query of ['page=0','year=1800','wingId=abc','limit=999'])await check('Reject invalid query '+query,async()=>{
    assert.equal((await request('/publications?'+query,reader)).status,400);
  });
  // Embedded one-page synthetic PDF keeps this check independent of local sample files.
  const pdf=Buffer.from('JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgNzkyXSAvUmVzb3VyY2VzIDw8IC9Gb250IDw8IC9GMSA0IDAgUiA+PiA+PiAvQ29udGVudHMgNSAwIFIgPj4KZW5kb2JqCjQgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iago1IDAgb2JqCjw8IC9MZW5ndGggNjAgPj4Kc3RyZWFtCkJUIC9GMSAxOCBUZiA2MCA3MDAgVGQgKFFBIGJyb3dzZXIgc2FtcGxlIHB1YmxpY2F0aW9uKSBUaiBFVAplbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1MzUgZiAKMDAwMDAwMDAwOSAwMDAwMCBuIAowMDAwMDAwMDU4IDAwMDAwIG4gCjAwMDAwMDAxMTUgMDAwMDAgbiAKMDAwMDAwMDI0MSAwMDAwMCBuIAowMDAwMDAwMzExIDAwMDAwIG4gCnRyYWlsZXIKPDwgL1NpemUgNiAvUm9vdCAxIDAgUiA+PgpzdGFydHhyZWYKNDIxCiUlRU9GCg==','base64');
  const storageKey=await saveFile(pdf);
  const file=await prisma.attachment.create({data:{publicationId:shown.id,fileName:'QA sample.pdf',mimeType:'application/pdf',size:pdf.length,storageKey}});
  const content='/attachments/'+file.id+'/content';
  const preview='/attachments/'+file.id+'/preview';
  await check('Original PDF response and download headers',async()=>{
    const inline=await request(content,reader);assert.equal(inline.status,200);assert.match(inline.headers.get('content-disposition'),/^inline/);
    assert.deepEqual(Buffer.from(await inline.arrayBuffer()),pdf);
    const download=await request(content+'?download=true',reader);assert.equal(download.status,200);assert.match(download.headers.get('content-disposition'),/^attachment/);
  });
  async function rule(fields){
    const response=await request('/admin/publication-access/'+shown.id,admin,{visibility:'ALL_STAFF',allowDownload:true,isShown:true,...fields});
    assert.equal(response.status,200);
  }
  await rule({allowDownload:false});
  await check('Downloads off blocks original file',async()=>{
    assert.equal((await request(content,reader)).status,403);
    assert.equal((await request(content+'?download=true',reader)).status,403);
    assert.equal((await(await request('/publications/library/'+shown.id,reader)).json()).canDownload,false);
  });
  await check('Restricted PDF preview renders PNG',async()=>{
    const response=await request(preview,reader);assert.equal(response.status,200);
    assert.equal(response.headers.get('content-type'),'image/png');
    assert.equal(Buffer.from(await response.arrayBuffer()).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  });
  await check('Last-page response is clear',async()=>assert.equal((await request(preview+'?page=2',reader)).status,404));
  await rule({visibility:'WING_ONLY'});
  await check('Wing-only blocks other-wing direct links',async()=>{
    for(const path of ['/publications/library/'+shown.id,content,preview])assert.equal((await request(path,other)).status,404);
    assert(!(await list('',other)).publications.some(p=>p.id===shown.id));
    assert.equal((await request('/publications/library/'+shown.id,reader)).status,200);
  });
  await rule({isShown:false});
  await check('Hide removes library and recent-list results',async()=>{
    assert(!(await list()).publications.some(p=>p.id===shown.id));
    const recent=await(await request('/publications?limit=5',reader)).json();
    assert(!recent.publications.some(p=>p.id===shown.id));
  });
  await check('Hide blocks details, original file and cached preview',async()=>{
    for(const path of ['/publications/library/'+shown.id,content,preview])assert.equal((await request(path,reader)).status,404);
  });
  await check('Hidden publication stays manageable',async()=>{
    const data=await(await request('/admin/publication-access?search='+marker,admin)).json();
    assert(data.publications.some(p=>p.id===shown.id&&p.accessRule.isShown===false));
  });
  await rule({});
  await check('Show restores reader access',async()=>{
    assert((await list()).publications.some(p=>p.id===shown.id));
    assert.equal((await request(content,reader)).status,200);
  });
  await check('Anonymous direct access is denied',async()=>{
    for(const path of ['/publications',content,preview])assert.equal((await request(path)).status,401);
  });
} finally {
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await prisma.$disconnect();
  await writeFile('../docs/testing/library-results.json',JSON.stringify({date:new Date().toISOString(),scope:'HTTP library, access and real PDF rendering in QA database',results},null,2));
}
console.log(JSON.stringify(results,null,2));
process.exitCode=results.some(r=>r.status==='Fail')?1:0;
