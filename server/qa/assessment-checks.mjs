import 'dotenv/config';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import bcrypt from 'bcryptjs';
const url=new URL(process.env.MIGRATION_DATABASE_URL);url.pathname='/cdrd_kms_qa';
Object.assign(process.env,{DATABASE_URL:url.href,DB_NAME:'cdrd_kms_qa',NODE_ENV:'test',CLIENT_URL:'http://localhost:5174',UPLOAD_DIR:'./uploads/qa'});
const {prisma}=await import('../src/config/database.js');
const {login}=await import('../src/modules/auth/auth.service.js');
const {default:app}=await import('../src/app.js');
const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
const base='http://127.0.0.1:'+server.address().port+'/api';
const results=[];
async function check(name,run) {
  try {await run();results.push({check:name,status:'Pass'});}
  catch(error){results.push({check:name,status:'Fail',details:error.message});}
}
async function request(path,user,body,method=body?'POST':'GET') {
  return fetch(base+path,{method,headers:{Cookie:user.cookie,...(body&&{'Content-Type':'application/json'})},...(body&&{body:JSON.stringify(body)})});
}
let originalSetting;
try {
  originalSetting=await prisma.setting.findUnique({where:{key:'requireReleaseAuthorization'}});
  const wings=await prisma.wing.findMany({where:{isActive:true},take:2});
  const category=await prisma.category.findFirst({where:{isActive:true}});
  const type=await prisma.publicationType.findFirst();
  async function account(roleName,wingId) {
    const designation=await prisma.designation.findUnique({where:{name:roleName==='Super Admin'?'Staff Officer I (SO I)':roleName}});
    const role=await prisma.role.findUnique({where:{name:roleName}});
    const password=randomBytes(20).toString('hex');
    const user=await prisma.user.create({data:{name:'QA '+roleName,username:'qa_assess_'+randomBytes(6).toString('hex'),
      designationId:designation.id,wingId,mustChangePassword:false,passwordHash:await bcrypt.hash(password,12),
      roles:{create:{roleId:role.id}}}});
    return {...user,cookie:'token='+(await login(user.username,password)).token};
  }
  const author=await account('Intern',wings[0].id);
  const officer=await account('Wing Officer',wings[0].id);
  const second=await account('Wing Head',wings[0].id);
  const outsider=await account('Wing Officer',wings[1].id);
  const senior=await account('Director General',wings[1].id);
  const admin=await account('Super Admin',wings[1].id);
  const ro=await account('Research Officer',wings[0].id);
  // Metadata-only documents isolate workflow tests from rendering and file delivery.
  async function paper(owner=author,status='PENDING_REVIEW') {
    return prisma.publication.create({data:{
      title:'QA assessment '+randomBytes(5).toString('hex'),abstract:'QA workflow sample publication.',
      year:2026,ownerId:owner.id,wingId:wings[0].id,categoryId:category.id,typeId:type.id,status,
      submittedAt:new Date(),authors:{create:{name:'QA Author'}},
      attachments:{create:{fileName:'QA workflow fixture.pdf',mimeType:'application/pdf',size:1}}
    }});
  }
  async function setting(value) {
    await prisma.setting.upsert({where:{key:'requireReleaseAuthorization'},create:{key:'requireReleaseAuthorization',value},update:{value}});
  }
  const pending=await paper();
  for(const user of [author,ro]) await check(user===author?'Intern cannot assess':'Research Officer cannot assess',async()=>{
    assert.equal((await request('/assessments/queue',user)).status,403);
    assert.equal((await request('/assessments/'+pending.id+'/claim',user,{})).status,403);
  });
  await check('Own-wing queue includes submission',async()=>{
    // Earlier QA runs can fill page one; search the whole queue for this fixture.
    let page=1,totalPages=1,found=false;
    do {
      const response=await request('/assessments/queue?limit=50&page='+page,officer);
      assert.equal(response.status,200);
      const data=await response.json();totalPages=data.totalPages;
      found=data.publications.some(p=>p.id===pending.id);page++;
    } while(!found&&page<=totalPages);
    assert(found);
  });
  await check('Other-wing officer cannot open or claim',async()=>{
    assert.equal((await request('/assessments/'+pending.id,outsider)).status,404);
    assert.equal((await request('/assessments/'+pending.id+'/claim',outsider,{})).status,404);
  });
  await check('Senior assessor can open across wings',async()=>assert.equal((await request('/assessments/'+pending.id,senior)).status,200));
  const own=await paper(officer);
  await check('Self-assessment denied',async()=>{
    assert.equal((await request('/assessments/'+own.id,officer)).status,404);
    assert.equal((await request('/assessments/'+own.id+'/claim',officer,{})).status,404);
  });
  await check('Unclaimed decision denied',async()=>assert.equal((await request('/assessments/'+pending.id+'/decision',officer,{decision:'APPROVE'})).status,409));
  let winner,loser;
  await check('Concurrent claim has one winner',async()=>{
    const responses=await Promise.all([officer,second].map(user=>request('/assessments/'+pending.id+'/claim',user,{})));
    assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
    winner=responses[0].status===200?officer:second;loser=winner===officer?second:officer;
  });
  await check('Other assessor cannot decide',async()=>assert.equal((await request('/assessments/'+pending.id+'/decision',loser,{decision:'APPROVE'})).status,409));
  for(const decision of ['REQUEST_CHANGES','REJECT']) await check(decision+' requires comments',async()=>{
    assert.equal((await request('/assessments/'+pending.id+'/decision',winner,{decision,comment:'   '})).status,400);
  });
  await check('Request changes clears claim and records feedback',async()=>{
    assert.equal((await request('/assessments/'+pending.id+'/decision',winner,{decision:'REQUEST_CHANGES',comment:'Clarify results.'})).status,200);
    const data=await prisma.publication.findUnique({where:{id:pending.id}});
    assert.equal(data.status,'CHANGES_REQUESTED');assert.equal(data.assignedAssessorId,null);
    const feedback=await(await request('/publications/'+pending.id+'/feedback',author)).json();
    assert.equal(feedback.assessments[0].comment,'Clarify results.');
  });
  await check('Revise and resubmit',async()=>{
    assert.equal((await request('/publications/'+pending.id,author,{abstract:'Revised results and explanation.'},'PATCH')).status,200);
    assert.equal((await request('/publications/'+pending.id+'/submit',author,{})).status,200);
    assert.equal((await request('/assessments/'+pending.id+'/claim',second,{})).status,200);
  });
  await setting(true);
  await check('Manual approval stays out of library',async()=>{
    const response=await request('/assessments/'+pending.id+'/decision',second,{decision:'APPROVE'});
    assert.equal(response.status,200);assert.equal((await response.json()).status,'APPROVED');
    assert.equal((await request('/publications/library/'+pending.id,author)).status,404);
  });
  await check('Staff cannot release',async()=>assert.equal((await request('/publications/'+pending.id+'/publish',officer,{})).status,403));
  await check('Release publishes once',async()=>{
    const responses=await Promise.all([1,2].map(()=>request('/publications/'+pending.id+'/publish',admin,{})));
    assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
    assert.equal((await request('/publications/library/'+pending.id,author)).status,200);
    assert.equal(await prisma.statusEvent.count({where:{publicationId:pending.id,toStatus:'PUBLISHED'}}),1);
  });
  const automatic=await paper();await setting(false);
  await check('Automatic release publishes on approval',async()=>{
    assert.equal((await request('/assessments/'+automatic.id+'/claim',officer,{})).status,200);
    const response=await request('/assessments/'+automatic.id+'/decision',officer,{decision:'APPROVE'});
    assert.equal(response.status,200);assert.equal((await response.json()).status,'PUBLISHED');
    assert.equal((await request('/publications/library/'+automatic.id,author)).status,200);
  });
  const rejected=await paper();
  await check('Reject records decision and history',async()=>{
    await request('/assessments/'+rejected.id+'/claim',officer,{});
    assert.equal((await request('/assessments/'+rejected.id+'/decision',officer,{decision:'REJECT',comment:'Insufficient evidence.'})).status,200);
    assert.equal(await prisma.assessment.count({where:{publicationId:rejected.id,decision:'REJECT'}}),1);
    assert.equal(await prisma.statusEvent.count({where:{publicationId:rejected.id,toStatus:'REJECTED'}}),1);
  });
  await check('Final decision cannot be overwritten',async()=>{
    assert.equal((await request('/assessments/'+rejected.id+'/decision',officer,{decision:'APPROVE'})).status,409);
    assert.equal(await prisma.assessment.count({where:{publicationId:rejected.id}}),1);
  });
} finally {
  if(originalSetting) await prisma.setting.update({where:{key:originalSetting.key},data:{value:originalSetting.value}});
  else await prisma.setting.deleteMany({where:{key:'requireReleaseAuthorization'}});
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await prisma.$disconnect();
  await writeFile('../docs/testing/assessment-results.json',JSON.stringify({date:new Date().toISOString(),
    scope:'HTTP workflow checks in isolated QA database; metadata-only document fixtures',results},null,2));
}
console.log(JSON.stringify(results,null,2));
process.exitCode=results.some(r=>r.status==='Fail')?1:0;
