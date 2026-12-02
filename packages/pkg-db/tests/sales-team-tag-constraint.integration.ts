import { afterAll, beforeAll, expect, test } from 'bun:test';
import { connectTestClient, disconnectTestClient } from './test-client';
import type { TestPrisma } from './test-client';

let prisma: TestPrisma;

beforeAll(async () => {
  prisma = connectTestClient();
});

afterAll(async () => {
  await disconnectTestClient(prisma);
});

test('crm tag has a named UNIQUE constraint usable by ON CONFLICT ON CONSTRAINT', async () => {
  const rows = await prisma.$queryRaw<
    Array<{ conname: string; contype: string; definition: string }>
  >`
    SELECT conname, contype::text AS contype, pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE connamespace = current_schema()::regnamespace
      AND conrelid = '"CrmTag"'::regclass
      AND conname = 'crm_tag_name_uniq'
  `;
  expect(rows).toHaveLength(1);
  expect(rows[0]?.contype).toBe('u');
  expect(rows[0]?.definition).toContain('UNIQUE (name)');

  await prisma.$executeRawUnsafe(`
    INSERT INTO "CrmTag" (name) VALUES ('{"en_US":"Catalog tag"}'::jsonb)
    ON CONFLICT ON CONSTRAINT "crm_tag_name_uniq" DO NOTHING
  `);
  await prisma.$executeRawUnsafe(`
    INSERT INTO "CrmTag" (name) VALUES ('{"en_US":"Catalog tag"}'::jsonb)
    ON CONFLICT ON CONSTRAINT "crm_tag_name_uniq" DO NOTHING
  `);
  const count = await prisma.$queryRaw<Array<{ count: bigint }>>`
    SELECT count(*)::bigint AS count FROM "CrmTag" WHERE name = '{"en_US":"Catalog tag"}'::jsonb
  `;
  expect(count[0]?.count).toBe(1n);
  await prisma.$executeRawUnsafe(
    `DELETE FROM "CrmTag" WHERE name = '{"en_US":"Catalog tag"}'::jsonb`,
  );
});
