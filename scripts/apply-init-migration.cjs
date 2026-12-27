/**
 * Applies prisma/migrations/20261227000000_init/migration.sql to Neon using the
 * in-process Prisma client (the schema-engine binary is blocked on this host),
 * then books the migration in _prisma_migrations exactly like `migrate dev`.
 * Run from apps/api: node ../../scripts/apply-init-migration.cjs
 */
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { PrismaClient } = require('@prisma/client');

const MIGRATION = '20261227000000_init';
const prisma = new PrismaClient();

const BOOKKEEPING = `CREATE TABLE IF NOT EXISTS "_prisma_migrations" (
  "id" VARCHAR(50) PRIMARY KEY NOT NULL,
  "checksum" VARCHAR(64) NOT NULL,
  "finished_at" TIMESTAMP(3),
  "migration_name" VARCHAR(255) NOT NULL,
  "logs" TEXT,
  "rolled_back_at" TIMESTAMP(3),
  "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "applied_steps_count" INTEGER NOT NULL DEFAULT 0
);`;

const main = async () => {
  if (process.argv.includes('--reset')) {
    // Neon's public schema is not role-owned, so drop our objects individually.
    await prisma.$executeRawUnsafe(
      'DROP TABLE IF EXISTS "_prisma_migrations", "RefreshToken", "ImageAsset", "Product", "Category", "User" CASCADE',
    );
    await prisma.$executeRawUnsafe('DROP TYPE IF EXISTS "Role"');
    console.log('dev schema objects reset');
  }
  const raw = readFileSync(resolve(__dirname, `../apps/api/prisma/migrations/${MIGRATION}/migration.sql`), 'utf8');
  const sql = raw.replace(/^\uFEFF/, '');
  const statements = sql
    .split(/;\r?\n/)
    .map((block) => block
      .split(/\r?\n/)
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n')
      .trim())
    .filter((s) => s);
  await prisma.$executeRawUnsafe(BOOKKEEPING);
  const already = await prisma.$queryRaw`SELECT 1 FROM _prisma_migrations WHERE migration_name = ${MIGRATION}`;
  if (already.length) {
    console.log(`${MIGRATION} already booked — nothing to do`);
    return;
  }
  for (const statement of statements) {
    try {
      // eslint-disable-next-line no-await-in-loop
      await prisma.$executeRawUnsafe(statement);
    } catch (error) {
      console.error(`STATEMENT FAILED: ${statement.slice(0, 90)}... => ${error.message}`);
      throw error;
    }
  }
  await prisma.$executeRawUnsafe(
    `INSERT INTO _prisma_migrations (id, checksum, migration_name, finished_at, applied_steps_count, started_at)
     VALUES (gen_random_uuid(), 'manual-apply', '${MIGRATION}', now(), 1, now())`,
  );
  const tables = await prisma.$queryRaw`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`;
  console.log(`applied ${statements.length} statements; tables:`, tables.map((t) => t.table_name).join(', '));
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
