import { beforeAll, expect, test } from 'bun:test';
import { SQL } from 'bun';
import { existsSync, readFileSync } from 'node:fs';
import {
  CATALOG_QUERY_SET,
  compareSchemas,
  createCatalogSessionFactory,
  parseTargets,
  readCatalog,
} from '@odoo/pkg-db/comparison';
import { BUSINESS_SECRET, FIXTURE_PASSWORD } from './fixture-server';

let referenceUrl = '';
let rewriteUrl = '';

function childEnvironment(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const key of ['PATH', 'HOME']) {
    const value = process.env[key];
    if (value) env[key] = value;
  }
  env.ODOO_REFERENCE_DATABASE_URL = referenceUrl;
  env.REWRITE_DATABASE_URL = rewriteUrl;
  return env;
}

beforeAll(() => {
  const interfaces = readFileSync('/proc/net/dev', 'utf8')
    .split('\n')
    .slice(2)
    .map((line) => line.split(':')[0]?.trim())
    .filter(Boolean);
  if (
    process.platform !== 'linux' ||
    !existsSync('/.dockerenv') ||
    readFileSync('/proc/1/comm', 'utf8').trim() !== 'postgres' ||
    interfaces.length !== 1 ||
    interfaces[0] !== 'lo'
  ) {
    throw new Error('comparison fixture cases require the isolated PostgreSQL container');
  }
  referenceUrl = `postgresql://postgres:${FIXTURE_PASSWORD}@127.0.0.1:55493/odoo_reference_fixture`;
  rewriteUrl = `postgresql://postgres:${FIXTURE_PASSWORD}@127.0.0.1:55493/rewrite_fixture`;
}, 60_000);

test('an independent fixture connection refuses writes in a read-only transaction', async () => {
  const target = parseTargets({
    reference: referenceUrl,
    rewrite: rewriteUrl,
  }).reference;
  const client = new SQL({
    hostname: target.host,
    port: target.port,
    database: target.database,
    username: target.user,
    password: target.password,
  });
  const reserved = await client.reserve();
  try {
    await reserved.unsafe('BEGIN TRANSACTION READ ONLY ISOLATION LEVEL REPEATABLE READ');
    await expect(
      reserved.unsafe(`INSERT INTO res_partner (name) VALUES ('${BUSINESS_SECRET}')`),
    ).rejects.toThrow(/read-only transaction/);
    await reserved.unsafe('ROLLBACK');
  } finally {
    await reserved.release();
    await client.close();
  }
});

test('explicit catalog settings ignore hostile ambient PG variables', async () => {
  const target = parseTargets({
    reference: referenceUrl,
    rewrite: rewriteUrl,
  }).reference;
  const saved = {
    PGHOST: process.env.PGHOST,
    PGPORT: process.env.PGPORT,
    PGUSER: process.env.PGUSER,
    PGPASSWORD: process.env.PGPASSWORD,
    PGDATABASE: process.env.PGDATABASE,
  };
  Object.assign(process.env, {
    PGHOST: 'db.example.internal',
    PGPORT: '65432',
    PGUSER: 'ambient_user',
    PGPASSWORD: 'ambient-secret-DO-NOT-PRINT',
    PGDATABASE: 'ambient_wrong_database',
  });
  try {
    const snapshot = await readCatalog(createCatalogSessionFactory(), target);
    expect(snapshot.database).toBe(target.database);
    expect(snapshot.tables.some((table) => table.name === 'res_partner')).toBe(true);
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('catalog reader calls only the six allowlisted statement ids', async () => {
  const calls: string[] = [];
  const factory = async () => ({
    session: {
      run: async (id: string) => {
        calls.push(id);
        return {
          rows: id === 'version' ? [{ version: '17.12', database: 'fixture' }] : [],
        };
      },
    },
    close: async () => {},
  });
  const target = parseTargets({
    reference: referenceUrl,
    rewrite: rewriteUrl,
  }).reference;
  await readCatalog(factory, target);
  expect(calls).toEqual(['begin', 'version', 'tables', 'columns', 'constraints', 'rollback']);
});

test('catalog session refuses arbitrary SQL and does not expose a query seam', async () => {
  const target = parseTargets({
    reference: referenceUrl,
    rewrite: rewriteUrl,
  }).reference;
  const connection = await createCatalogSessionFactory()(target);
  const loose = connection.session as unknown as {
    query?: unknown;
    run: (id: string) => Promise<unknown>;
  };
  try {
    expect(loose.query).toBeUndefined();
    const forbidden = [
      'SELECT * FROM res_partner',
      `INSERT INTO res_partner (name) VALUES ('${BUSINESS_SECRET}')`,
      'DROP TABLE res_partner',
      'BEGIN',
      'toString',
      'constructor',
      '__proto__',
    ];
    await Promise.all(forbidden.map((sql) => expect(loose.run(sql)).rejects.toThrow(/allowlist/)));
  } finally {
    await connection.close();
  }
});

test('guards reject a missing, shared, reserved or remote target', () => {
  expect(() => parseTargets({ reference: referenceUrl, rewrite: referenceUrl })).toThrow(
    /same database/,
  );
  expect(() => parseTargets({ reference: undefined, rewrite: rewriteUrl })).toThrow();
  expect(() =>
    parseTargets({
      reference: referenceUrl,
      rewrite: 'postgresql://postgres:p@127.0.0.1:55432/rewrite_fixture',
    }),
  ).toThrow(/reserved/);
  expect(() =>
    parseTargets({
      reference: referenceUrl,
      rewrite: 'postgresql://postgres:p@db.example.internal:55492/rewrite_fixture',
    }),
  ).toThrow();
});

test('real fixtures classify mapped and unknown concepts and emit no sensitive values', async () => {
  const targets = parseTargets({
    reference: referenceUrl,
    rewrite: rewriteUrl,
  });
  const factory = createCatalogSessionFactory();
  const report = compareSchemas({
    reference: await readCatalog(factory, targets.reference),
    rewrite: await readCatalog(factory, targets.rewrite),
    targets,
  });
  const encoded = JSON.stringify(report);
  const partner = report.concepts.find((item) => item.source === 'public.res_partner');
  expect(partner?.status).toBe('mapped');
  expect(partner?.differences).toContain('column id: integer -> bigint (evidenced generated ID)');
  expect(report.concepts.find((item) => item.source === 'public.res_unmapped_source')?.status).toBe(
    'unknown',
  );
  expect(report.concepts.find((item) => item.target === 'public.MysteryThing')?.status).toBe(
    'unknown',
  );
  expect(report.concepts.find((item) => item.source === 'archive.res_partner')?.status).toBe(
    'unknown',
  );
  expect(report.concepts.find((item) => item.target === 'archive.Partner')?.status).toBe('unknown');
  expect(partner?.differences.join(' ')).not.toContain('legacy_only');
  expect(encoded).toContain(CATALOG_QUERY_SET);
  expect(encoded).not.toContain(FIXTURE_PASSWORD);
  expect(encoded).not.toContain(BUSINESS_SECRET);
  expect(encoded).not.toContain('"password"');
});

test('child CLI receives an explicit environment allowlist only', async () => {
  const env = childEnvironment();
  expect(Object.keys(env).sort()).toEqual([
    'HOME',
    'ODOO_REFERENCE_DATABASE_URL',
    'PATH',
    'REWRITE_DATABASE_URL',
  ]);
  const cli = new URL('../cli.ts', import.meta.url).pathname;
  const sentinel = 'ambient-leak-DO-NOT-PRINT';
  process.env.SENTINEL_AMBIENT = sentinel;
  process.env.PGDATABASE = 'ambient_wrong_database';
  try {
    const child = Bun.spawn({
      cmd: [process.execPath, '--no-env-file', cli],
      env,
      stdout: 'pipe',
      stderr: 'pipe',
    });
    const [stdout, stderr, code] = await Promise.all([
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
      child.exited,
    ]);
    expect(code).toBe(0);
    expect(`${stdout}${stderr}`).not.toContain(sentinel);
    expect(`${stdout}${stderr}`).not.toContain('ambient_wrong_database');
    expect(stdout).not.toContain(FIXTURE_PASSWORD);
    const report = JSON.parse(stdout);
    expect(report.reportVersion).toBe('comparison-report-v1');
    expect(report.provenance.targets[0].database).toBe('odoo_reference_fixture');
    expect(report.provenance.capturedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  } finally {
    delete process.env.SENTINEL_AMBIENT;
    delete process.env.PGDATABASE;
  }
});
