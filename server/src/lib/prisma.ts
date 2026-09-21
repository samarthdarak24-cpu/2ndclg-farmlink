import { PrismaClient } from '@prisma/client';

declare global {
  var prisma: PrismaClient | undefined;
}

// `PRISMA_LOG_QUERIES=1` opts back into the very chatty per-query logging;
// off by default because it floods the dev console and slows SQLite down.
const logQueries = process.env.PRISMA_LOG_QUERIES === '1';

export const prisma = global.prisma || new PrismaClient({
  log: logQueries ? ['query', 'error'] : ['error'],
});

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}
