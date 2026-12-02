import { getPrisma } from '@odoo/pkg-db/client';
import { testDatabaseUrl } from './test-database';

export type TestPrisma = ReturnType<typeof getPrisma>;

/** Connect through the fail-closed test database URL guard. */
export function connectTestClient(): TestPrisma {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  return getPrisma();
}

export async function disconnectTestClient(prisma?: TestPrisma): Promise<void> {
  await prisma?.$disconnect();
}
