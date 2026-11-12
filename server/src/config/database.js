import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

export const prisma = new PrismaClient({
  datasources: {
    db: {
      url: env.DATABASE_URL,
    },
  },
});

export async function connectDatabase() {
  try {
    await prisma.$connect();

    // Test whether MySQL can execute a query
    await prisma.$queryRaw`SELECT 1 AS connection_test`;

    console.log('✅ MySQL connected successfully using Prisma');
  }catch (error) {
    console.error('❌ MySQL connection failed:', error.message);
    throw error;
  }
}

