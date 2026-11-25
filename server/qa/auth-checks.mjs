import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

// All child processes use the isolated QA database, never the normal portal database.
const url = new URL(process.env.MIGRATION_DATABASE_URL);
url.pathname = '/cdrd_kms_qa';
Object.assign(process.env, {
  DATABASE_URL: url.href, MIGRATION_DATABASE_URL: url.href,
  DB_NAME: 'cdrd_kms_qa', NODE_ENV: 'test',
  UPLOAD_DIR: './uploads/qa', CLIENT_URL: 'http://localhost:5174'
});

if (!process.env.QA_CASE) {
  Object.assign(process.env, {
    JWT_SECRET: randomBytes(32).toString('hex'),
    SEED_ADMIN_USERNAME: 'qa_admin',
    SEED_ADMIN_PASSWORD: randomBytes(20).toString('hex'),
    TEST_USER_PASSWORD: randomBytes(20).toString('hex')
  });
  for (const seed of ['prisma/seed.js', 'prisma/seed-test-users.js']) {
    const result = spawnSync(process.execPath, [seed], { env: process.env, encoding: 'utf8' });
    if (result.status !== 0) throw new Error('QA seed failed');
  }
  // Refresh only the named QA fixtures so this suite can run again with fresh passwords.
  const { prisma } = await import('../src/config/database.js');
  const bcrypt = (await import('bcryptjs')).default;
  for (const username of ['dg_test','dd_test','cc_test','so_test','head_test','officer_test','research_test','intern_test','qa_admin']) {
    await prisma.user.update({where:{username},data:{
      passwordHash:await bcrypt.hash(username==='qa_admin'?process.env.SEED_ADMIN_PASSWORD:process.env.TEST_USER_PASSWORD,12),
      isActive:true, mustChangePassword:username==='qa_admin'
    }});
  }
  await prisma.$disconnect();
  const cases = [
    ...['dg_test','dd_test','cc_test','so_test','head_test','officer_test','research_test','intern_test','qa_admin'].map(name => 'login:'+name),
    'invalid','disabled','temporary','reset','sessions','limit','password'
  ];
  const results = cases.map(name => {
    const result = spawnSync(process.execPath, ['qa/auth-checks.mjs'], {
      env: { ...process.env, QA_CASE: name }, encoding: 'utf8'
    });
    return { check: name, status: result.status === 0 ? 'Pass' : 'Fail',
      details: result.status === 0 ? 'Expected API behaviour verified' : result.stdout.slice(-1000) + result.stderr.slice(-1000) };
  });
  writeFileSync('../docs/testing/auth-results.json', JSON.stringify({
    date: new Date().toISOString(), database: 'cdrd_kms_qa',
    scope: 'Real HTTP requests and MySQL; frontend/browser checks pending', results
  }, null, 2));
  console.log(JSON.stringify(results, null, 2));
  process.exitCode = results.some(result => result.status === 'Fail') ? 1 : 0;
} else {
  const { default: app } = await import('../src/app.js');
  const { prisma } = await import('../src/config/database.js');
  const bcrypt = (await import('bcryptjs')).default;
  const jwt = (await import('jsonwebtoken')).default;
  const { login } = await import('../src/modules/auth/auth.service.js');
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:'+server.address().port+'/api';
  const password = process.env.TEST_USER_PASSWORD;
  async function request(path, body, cookie, method = body ? 'POST' : 'GET') {
    return fetch(base+path, { method, headers: {
      ...(body && {'Content-Type':'application/json'}), ...(cookie && {Cookie:cookie})
    }, ...(body && {body:JSON.stringify(body)}) });
  }
  async function token(name='intern_test') {
    return 'token='+(await login(name,password)).token;
  }
  async function fixture(fields={}) {
    const source = await prisma.user.findUnique({where:{username:'intern_test'}});
    return prisma.user.create({data:{
      username:'qa_'+randomBytes(8).toString('hex'), name:'QA temporary account',
      passwordHash:await bcrypt.hash(password,12), designationId:source.designationId,
      mustChangePassword:false, ...fields
    }});
  }
  try {
    const name = process.env.QA_CASE;
    if (name.startsWith('login:')) {
      const username=name.split(':')[1];
      const response=await request('/auth/login',{username,password:username==='qa_admin'?process.env.SEED_ADMIN_PASSWORD:password});
      assert.equal(response.status,200);
      const cookie=response.headers.get('set-cookie');
      assert.match(cookie,/HttpOnly/i); assert.match(cookie,/SameSite=Strict/i);
      assert.equal((await request('/auth/me',null,cookie.split(';')[0])).status,200);
    } else if(name==='invalid') {
      for(const username of ['intern_test','nonexistent_qa']) {
        const response=await request('/auth/login',{username,password:'wrong'});
        assert.equal(response.status,401);
        assert.equal((await response.json()).message,'Invalid credentials');
      }
    } else if(name==='disabled') {
      const user=await fixture();
      const cookie=await token(user.username);
      await prisma.user.update({where:{id:user.id},data:{isActive:false,sessionVersion:{increment:1}}});
      assert.equal((await request('/auth/me',null,cookie)).status,401);
      assert.equal((await request('/auth/login',{username:user.username,password})).status,401);
      await prisma.user.update({where:{id:user.id},data:{isActive:true}});
      assert.equal((await request('/auth/me',null,cookie)).status,401);
    } else if(name==='temporary') {
      const user=await fixture({mustChangePassword:true});
      const cookie=await token(user.username);
      assert.equal((await request('/publications',null,cookie)).status,403);
      assert.equal((await request('/auth/change-password',{currentPassword:password,newPassword:password+'new'},cookie)).status,200);
      assert.equal((await request('/auth/me',null,cookie)).status,401);
    } else if(name==='reset') {
      const user=await fixture();
      const cookie=await token(user.username);
      const {resetPassword}=await import('../src/modules/admin/user.service.js');
      const admin=await prisma.user.findUnique({where:{username:'qa_admin'}});
      await resetPassword(user.id,password+'reset',admin.id);
      assert.equal((await request('/auth/me',null,cookie)).status,401);
      assert.equal((await request('/auth/login',{username:user.username,password})).status,401);
      const response=await request('/auth/login',{username:user.username,password:password+'reset'});
      assert.equal(response.status,200); assert.equal((await response.json()).mustChangePassword,true);
    } else if(name==='sessions') {
      const cookie=await token();
      const response=await request('/auth/logout',{},cookie);
      assert.equal(response.status,200); assert.match(response.headers.get('set-cookie'),/Expires=Thu, 01 Jan 1970/i);
      assert.equal((await request('/auth/me')).status,401);
      const expired=jwt.sign({id:1},process.env.JWT_SECRET,{expiresIn:-1});
      assert.equal((await request('/auth/me',null,'token='+expired)).status,401);
    } else if(name==='limit') {
      for(let n=0;n<5;n++) assert.equal((await request('/auth/login',{username:'missing',password:'wrong'})).status,401);
      assert.equal((await request('/auth/login',{username:'missing',password:'wrong'})).status,429);
    } else if(name==='password') {
      const cookie=await token();
      for(const body of [
        {currentPassword:'wrong',newPassword:password+'new'},
        {currentPassword:password,newPassword:'short'},
        {currentPassword:password,newPassword:'é'.repeat(37)}
      ]) assert.equal((await request('/auth/change-password',body,cookie)).status,400);
      assert.equal((await request('/auth/me',null,cookie)).status,200);
    }
  } finally {
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
    await prisma.$disconnect();
  }
}
