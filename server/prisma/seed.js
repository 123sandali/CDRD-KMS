import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const wings = [
  'Aeronautical', 'Ammo & Explosive', 'Armament & Ballistics',
  'Cyber Security', 'Electrical & Mechanical', 'IT & GIS',
  'Marine', 'Nano and Modern Technology',
  'Radio & Electronic', 'Satellite & Surveillance'
];

// Keep designation names aligned with their roles for automatic assignment.
const designations = [
  'Director General', 'Deputy Director', 'Chief Controller',
  'Staff Officer I (SO I)', 'Wing Head', 'Wing Officer',
  'Research Officer', 'Intern'
];

const categories = [
  'Artificial Intelligence', 'Cybersecurity', 'Geospatial Technology',
  'Electronics', 'Mechanical Engineering', 'Materials Science',
  'Communication Systems', 'Other'
];

const types = ['Research Paper', 'Technical Report', 'Article', 'Guide'];

const permissions = [
  'publication:read', 'publication:download',
  'publication:create', 'publication:update', 'publication:submit',
  'publication:assess', 'publication:claim', 'publication:publish',
  'admin:users', 'admin:roles', 'admin:organization',
  'admin:access', 'admin:settings', 'audit:view'
];

async function seed() {
  // Reference data
  for (const name of wings)
    await prisma.wing.upsert({ where: { name }, update: {}, create: { name } });

  for (const name of designations)
    await prisma.designation.upsert({ where: { name }, update: {}, create: { name } });

  for (const name of categories)
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });

  for (const name of types)
    await prisma.publicationType.upsert({ where: { name }, update: {}, create: { name } });

  // Permissions
  for (const key of permissions)
    await prisma.permission.upsert({ where: { key }, update: {}, create: { key } });

  // Role permissions
  const allRoles = ['Super Admin', ...designations];

  for (const name of allRoles) {
    const role = await prisma.role.upsert({
      where: { name }, update: {}, create: { name }
    });

    const allowed = permissions.filter(key =>
      name === 'Super Admin' ||
      (!key.startsWith('admin:') &&
       key !== 'audit:view' &&
       key !== 'publication:publish' &&
       (key !== 'publication:assess' && key !== 'publication:claim' ||
        !['Research Officer', 'Intern'].includes(name)))
    );

    for (const key of allowed) {
      const permission = await prisma.permission.findUnique({ where: { key } });

      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: role.id,
            permissionId: permission.id
          }
        },
        update: {},
        create: { roleId: role.id, permissionId: permission.id }
      });
    }
  }

  // Initial administrator
  const username = process.env.SEED_ADMIN_USERNAME;
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!username || !password || password.length < 12)
    throw new Error('Set SEED_ADMIN_USERNAME and a 12+ character SEED_ADMIN_PASSWORD');

  const designation = await prisma.designation.findUnique({
    where: { name: 'Staff Officer I (SO I)' }
  });

  const adminRole = await prisma.role.findUnique({
    where: { name: 'Super Admin' }
  });

  const existing = await prisma.user.findUnique({ where: { username } });

  if (!existing) {
    const admin = await prisma.user.create({
      data: {
        name: 'Initial Administrator',
        username,
        passwordHash: await bcrypt.hash(password, 12),
        designationId: designation.id,
        mustChangePassword: true
      }
    });

    await prisma.userRole.create({
      data: { userId: admin.id, roleId: adminRole.id }
    });
  }

  console.log('CDRD initial data seeded successfully.');
}

seed()
  .catch(console.error)
  .finally(() => prisma.$disconnect());