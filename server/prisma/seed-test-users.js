import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Local test accounts cover the staff roles using the same wing.
const accounts = [
  ['dg_test', 'Director General'],
  ['dd_test', 'Deputy Director'],
  ['cc_test', 'Chief Controller'],
  ['so_test', 'Staff Officer I (SO I)'],
  ['head_test', 'Wing Head'],
  ['officer_test', 'Wing Officer'],
  ['research_test', 'Research Officer'],
  ['intern_test', 'Intern']
];

async function main() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Test accounts are not allowed in production');

  const password = process.env.TEST_USER_PASSWORD;
  if (!password || password.length < 12)
    throw new Error('Set TEST_USER_PASSWORD (minimum 12 characters)');

  const hash = await bcrypt.hash(password, 12);
  const wing = await prisma.wing.findUnique({
    where: { name: 'IT & GIS' }
  });

  if (!wing) throw new Error('Run the initial seed first');

  for (const [username, name] of accounts) {
    const designation = await prisma.designation.findUnique({
      where: { name }
    });

    const role = await prisma.role.findUnique({
      where: { name }
    });

    if (!designation || !role)
      throw new Error(`Missing designation or role: ${name}`);

    await prisma.user.upsert({
      where: { username },
      update: {},
      create: {
        username,
        name: `Test ${name}`,
        passwordHash: hash,
        designationId: designation.id,
        wingId: wing.id,
        mustChangePassword: false,
        roles: { create: { roleId: role.id } }
      }
    });
  }

  console.log('Eight test accounts created successfully');
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());