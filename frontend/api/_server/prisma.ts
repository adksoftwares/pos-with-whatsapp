import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { __posPrisma?: PrismaClient };

export const prisma =
  globalForPrisma.__posPrisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__posPrisma = prisma;
}
