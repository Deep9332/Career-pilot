import { PrismaClient } from '@prisma/client';

declare global {
  var __careerpilotPrisma: PrismaClient | undefined;
}

export const prisma =
  globalThis.__careerpilotPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalThis.__careerpilotPrisma = prisma;
}

/** Checks PostgreSQL connectivity by running a minimal SELECT 1 query. */
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
