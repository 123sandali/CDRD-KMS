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
async function check(name,run){try{await run();results.push({check:name,status:'Pass'});}catch(error){results.push({check:name,status:'Fail',details:error.message});}}
async function request(path,user,body,method=body?'PUT':'GET'){
  return fetch(base+path,{method,headers:{...(user&&{Cookie:user.cookie}),...(body&&{'Content-Type':'application/json'})},...(body&&{body:JSON.stringify(body)})});
}
let changedRole,oldPermissions;
try{
  const marker='qa_admin_'+randomBytes(5).toString('hex');
  const wing=await prisma.wing.findFirst({where:{isActive:true}});
  const password=randomBytes(20).toString('hex');
  const roles=await prisma.role.findMany();
  const designations=await prisma.designation.findMany();
  async function fixture(roleName){
    const user=await prisma.user.create({data:{name:marker+' '+roleName,username:marker+'_'+roles.find(r=>r.name===roleName).id,
      passwordHash:await bcrypt.hash(password,12),designationId:designations.find(d=>d.name===(roleName==='Super Admin'?'Staff Officer I (SO I)':roleName)).id,
      wingId:wing.id,mustChangePassword:false,roles:{create:{roleId:roles.find(r=>r.name===roleName).id}}}});
    return {...user,cookie:'token='+(await login(user.username,password)).token};
  }
  const admin=await fixture('Super Admin');
  const staff=await fixture('Intern');
  for(const path of ['/admin/users','/admin/organization/wings','/admin/role-permissions','/admin/publication-access','/admin/settings','/admin/activity']){
    await check('Staff denied '+path,async()=>assert.equal((await request(path,staff)).status,403));
    await check('Anonymous denied '+path,async()=>assert.equal((await request(path)).status,401));
  }
  await check('User options include mapped designations',async()=>{
    const data=await(await request('/admin/users/options',admin)).json();
    assert.equal(data.designations.length,8);assert(data.designations.every(d=>roles.some(r=>r.name===d.name)));
  });
  let created;
  const payload={name:'QA Created Account',username:marker+'_created',password,designationId:designations.find(d=>d.name==='Intern').id,wingId:wing.id};
  await check('Create account assigns designation role',async()=>{
    const response=await request('/admin/users',admin,payload,'POST');assert.equal(response.status,201);created=await response.json();
    const data=await prisma.user.findUnique({where:{id:created.id},include:{roles:{include:{role:true}}}});
    assert.equal(data.mustChangePassword,true);assert.deepEqual(data.roles.map(r=>r.role.name),['Intern']);
  });
  await check('Duplicate username rejected',async()=>assert.equal((await request('/admin/users',admin,payload,'POST')).status,409));
  await check('Client cannot inject Super Admin role',async()=>assert.equal((await request('/admin/users',admin,{...payload,username:marker+'_bad',roleIds:[roles.find(r=>r.name==='Super Admin').id]},'POST')).status,400));
  await check('Edit account replaces staff role',async()=>{
    const designation=designations.find(d=>d.name==='Research Officer');
    assert.equal((await request('/admin/users/'+created.id,admin,{name:'QA Edited Account',designationId:designation.id,wingId:wing.id})).status,200);
    const data=await prisma.userRole.findMany({where:{userId:created.id},include:{role:true}});
    assert.deepEqual(data.map(r=>r.role.name),['Research Officer']);
  });
  await check('Admin designation edit preserves admin access',async()=>{
    assert.equal((await request('/admin/users/'+admin.id,admin,{name:admin.name,designationId:designations.find(d=>d.name==='Intern').id,wingId:wing.id})).status,200);
    assert.equal((await request('/admin/users',admin)).status,200);
  });
  await check('Cannot disable own account',async()=>assert.equal((await request('/admin/users/'+admin.id+'/status',admin,{isActive:false},'PATCH')).status,400));
  await check('Disable and enable account',async()=>{
    assert.equal((await request('/admin/users/'+staff.id+'/status',admin,{isActive:false},'PATCH')).status,200);
    assert.equal((await request('/auth/me',staff)).status,401);
    assert.equal((await request('/admin/users/'+staff.id+'/status',admin,{isActive:true},'PATCH')).status,200);
    assert.equal((await request('/auth/me',staff)).status,401);
    staff.cookie='token='+(await login(staff.username,password)).token;
  });
  for(const kind of ['wings','categories'])await check('Create rename deactivate '+kind,async()=>{
    const response=await request('/admin/organization/'+kind,admin,{name:marker+' '+kind,isActive:true},'POST');
    assert.equal(response.status,201);const item=await response.json();
    assert.equal((await request('/admin/organization/'+kind+'/'+item.id,admin,{name:marker+' renamed '+kind,isActive:false})).status,200);
    const options=await(await request('/'+kind,staff)).json();assert(!options.some(x=>x.id===item.id));
    const all=await(await request('/admin/organization/'+kind,admin)).json();assert(all.some(x=>x.id===item.id&&!x.isActive));
  });
  const roleData=await(await request('/admin/role-permissions',admin)).json();
  const intern=roleData.roles.find(r=>r.name==='Intern');
  const superAdmin=roleData.roles.find(r=>r.name==='Super Admin');
  await check('Super Admin permissions locked',async()=>{
    assert.equal(superAdmin.locked,true);
    assert.equal((await request('/admin/role-permissions/'+superAdmin.id,admin,{permissions:[]})).status,403);
  });
  await check('Admin permissions cannot be added through editor',async()=>assert.equal((await request('/admin/role-permissions/'+intern.id,admin,{permissions:['admin:users']})).status,400));
  changedRole=intern.id;oldPermissions=intern.permissions.filter(p=>roleData.editablePermissions.includes(p));
  await check('Permission change applies to existing session',async()=>{
    const allowed=oldPermissions.filter(p=>p!=='publication:read');
    assert.equal((await request('/admin/role-permissions/'+intern.id,admin,{permissions:allowed})).status,200);
    assert.equal((await request('/publications',staff)).status,403);
    assert.equal((await request('/admin/role-permissions/'+intern.id,admin,{permissions:oldPermissions})).status,200);
    assert.equal((await request('/publications',staff)).status,200);
  });
  await check('Activity filter resolves account names',async()=>{
    const response=await request('/admin/activity?user='+encodeURIComponent(admin.username)+'&action=USER_CREATED',admin);
    assert.equal(response.status,200);const data=await response.json();assert(data.total>=1);
    assert(data.events.every(e=>e.user.username===admin.username));
    assert(data.events.some(e=>e.account?.id===created.id&&e.account.name==='QA Edited Account'));
  });
  await check('Activity action and empty-result filters',async()=>{
    const data=await(await request('/admin/activity?user=nonexistent_qa_user&action=USER',admin)).json();
    assert.equal(data.total,0);assert.deepEqual(data.events,[]);
  });
  await check('Activity invalid ID rejected',async()=>assert.equal((await request('/admin/activity?userId=abc',admin)).status,400));
}finally{
  if(changedRole&&oldPermissions){
    const editable=['publication:read','publication:download','publication:create','publication:update','publication:submit','publication:assess','publication:claim'];
    await prisma.$transaction(async tx=>{
      await tx.rolePermission.deleteMany({where:{roleId:changedRole,permission:{key:{in:editable}}}});
      const permissions=await tx.permission.findMany({where:{key:{in:oldPermissions}}});
      if(permissions.length)await tx.rolePermission.createMany({data:permissions.map(p=>({roleId:changedRole,permissionId:p.id}))});
    });
  }
  server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await prisma.$disconnect();
  await writeFile('../docs/testing/admin-results.json',JSON.stringify({date:new Date().toISOString(),scope:'Admin HTTP and isolated MySQL checks; browser checks pending',results},null,2));
}
console.log(JSON.stringify(results,null,2));process.exitCode=results.some(r=>r.status==='Fail')?1:0;
