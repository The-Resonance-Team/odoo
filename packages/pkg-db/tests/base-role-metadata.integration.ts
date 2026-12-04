import { afterAll, beforeAll, expect, test } from 'bun:test';
import { Client } from 'pg';
import { testDatabaseUrl } from './test-database';

let prisma: typeof import('@odoo/pkg-db/client').prisma;
const rollback = new Error('roll back test data');

beforeAll(async () => {
  process.env.DATABASE_URL = testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL);
  ({ prisma } = await import('@odoo/pkg-db/client'));
});

afterAll(async () => {
  await prisma?.$disconnect();
});

test('role privilege and category links preserve existing role identities', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const parent = await tx.addonCategory.create({
        data: { name: { en_US: 'Parent' }, visible: true },
      });
      const child = await tx.addonCategory.create({
        data: { name: { en_US: 'Child' }, parentId: parent.id },
      });
      const privilege = await tx.rolePrivilege.create({
        data: {
          name: { en_US: 'Privilege' },
          description: { en_US: 'Description' },
          categoryId: child.id,
        },
      });
      const role = await tx.role.create({
        data: {
          name: { en_US: 'Role' },
          privilegeId: privilege.id,
          apiKeyDurationDays: 0,
        },
      });
      expect(parent.id).toBeGreaterThan(0n);
      expect(privilege.id).toBeGreaterThan(0n);
      expect(role.id).toBeGreaterThan(0n);
      expect(role.privilegeId).toBe(privilege.id);
      await tx.addonCategory.delete({ where: { id: parent.id } });
      expect((await tx.addonCategory.findUniqueOrThrow({ where: { id: child.id } })).parentId).toBe(
        null,
      );
      await tx.addonCategory.delete({ where: { id: child.id } });
      expect(
        (
          await tx.rolePrivilege.findUniqueOrThrow({
            where: { id: privilege.id },
          })
        ).categoryId,
      ).toBe(null);
      await tx.rolePrivilege.delete({ where: { id: privilege.id } });
      expect((await tx.role.findUniqueOrThrow({ where: { id: role.id } })).privilegeId).toBe(null);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('a role API-key duration cannot be negative', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      await tx.role.create({
        data: { name: { en_US: 'Role' }, apiKeyDurationDays: -1 },
      });
    }),
  ).rejects.toMatchObject({
    code: 'P2039',
    meta: {
      modelName: 'Role',
      driverAdapterError: { cause: { originalCode: '23514' } },
    },
  });
});

test('decimal precision stores named digits with a generated BigInt ID', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const data = { name: crypto.randomUUID(), digits: 3 };
      const created = await tx.decimalPrecision.create({ data });
      expect(created.id).toBeGreaterThan(0n);
      expect(await tx.decimalPrecision.findUnique({ where: { id: created.id } })).toMatchObject(
        data,
      );
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});

test('decimal precision names are unique', async () => {
  await expect(
    prisma.$transaction(async (tx) => {
      const name = crypto.randomUUID();
      await tx.decimalPrecision.create({ data: { name, digits: 2 } });
      await tx.decimalPrecision.create({ data: { name, digits: 3 } });
    }),
  ).rejects.toMatchObject({ code: 'P2002' });
});

async function migrationSql(...names: string[]) {
  const statements = await Promise.all(
    names.map((name) => {
      const path = new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url);
      return Bun.file(path).text();
    }),
  );
  return statements.join('\n');
}

test('role metadata migration preserves existing data and the unvalidated country check', async () => {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  const schema = `metadata_${crypto.randomUUID().replaceAll('-', '')}`;
  let created = false;
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA "${schema}"`);
    created = true;
    await client.query(`SET search_path TO "${schema}", public`);
    await client.query(
      await migrationSql(
        '20261128063000_init',
        '20261128070000_foundation',
        '20261128120000_partner_classification',
      ),
    );
    await client.query(
      `INSERT INTO "Country" (code, name, "postalRequirement") VALUES ('x', '{}', 'optional')`,
    );
    await client.query(`INSERT INTO "Role" (name, "isShared") VALUES ('{"en_US":"kept"}', true)`);
    await client.query(
      await migrationSql('20261128130000_snake_case', '20261128140000_base_locale_banking'),
    );
    const before = await client.query(
      'SELECT id, name, description, sequence, is_shared, created_at, updated_at FROM "Role"',
    );
    const path = new URL(
      '../prisma/migrations/20261128150000_base_role_metadata/migration.sql',
      import.meta.url,
    );
    await client.query(await Bun.file(path).text());
    const after = await client.query(
      'SELECT id, name, description, sequence, is_shared, created_at, updated_at FROM "Role"',
    );
    expect(after.rows).toEqual(before.rows);
    expect(
      (await client.query('SELECT privilege_id, api_key_duration_days FROM "Role"')).rows,
    ).toEqual([{ privilege_id: null, api_key_duration_days: null }]);
    expect((await client.query('SELECT code FROM "Country"')).rows).toEqual([{ code: 'x' }]);
    const check = await client.query<{ convalidated: boolean }>(`
      SELECT convalidated FROM pg_constraint
      WHERE conrelid = '"Country"'::regclass AND conname = 'Country_code_check'
    `);
    expect(check.rows).toEqual([{ convalidated: false }]);
    await expect(
      client.query(`UPDATE "Country" SET postal_requirement = 'required' WHERE code = 'x'`),
    ).rejects.toMatchObject({ code: '23514' });
  } finally {
    if (created) await client.query(`DROP SCHEMA "${schema}" CASCADE`);
    await client.end();
  }
});
