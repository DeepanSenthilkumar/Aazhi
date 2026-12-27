import { PrismaClient } from '@prisma/client';

/** Single shared client — Prisma pools connections internally (pooled URL + PgBouncer). */
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

export default prisma;
