import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';

async function main() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log('PostgreSQL connection succeeded.');
  } catch (err) {
    const maskedUrl = env.DATABASE_URL.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:***@');
    console.error(`PostgreSQL connection failed for ${maskedUrl}`);
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main();
