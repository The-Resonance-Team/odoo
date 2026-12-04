import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, test } from 'bun:test';
import { commitAnalyticPlanBatch } from '@odoo/pkg-db/migration';
import {
  EXPECTED_MIGRATIONS,
  createLegacyEvidenceFixture,
  readMigrationCatalog,
  stopMigrationFixture,
} from '@odoo/pkg-db/migration-fixture';
import type { FixtureGrant, MigrationCatalog } from '@odoo/pkg-db/migration-fixture';

let grant: FixtureGrant;
let catalog: MigrationCatalog;

beforeAll(async () => {
  grant = await createLegacyEvidenceFixture();
  catalog = readMigrationCatalog(grant);
}, 60_000);

afterAll(async () => {
  if (grant) await stopMigrationFixture(grant);
}, 60_000);

test('an upgraded untyped row blocks public migration and invalidates the old checkpoint', async () => {
  expect((await catalog.appliedMigrations()).sort()).toEqual([...EXPECTED_MIGRATIONS].sort());
  expect(await catalog.evidenceDetailsFor('legacy-upgrade-scope')).toEqual([
    {
      sourceInstallation: 'legacy-upgrade',
      sourceModel: 'account.analytic.plan',
      sourceRecordId: 'legacy-plan',
      sourceKind: 'legacy-untyped',
      sourceValue: 'legacy-value',
    },
  ]);
  expect(await catalog.checkpointCount('legacy-upgrade-batch')).toBe(1);

  const result = await commitAnalyticPlanBatch(grant, {
    source: {
      installation: 'legacy-upgrade',
      version: '20.0',
      addonProfile: 'base',
      scriptVersion: 'tracer-1',
    },
    target: {
      mode: 'disposable-fixture',
      database: grant.database,
      runLabel: grant.runLabel,
    },
    batch: {
      scope: 'legacy-upgrade-scope',
      batchKey: 'legacy-upgrade-replay',
      items: [
        {
          model: 'account.analytic.plan',
          recordId: 'legacy-plan',
          sourcePlanName: 'Legacy plan',
        },
      ],
    },
  });

  expect(result.checkpoint).toBeNull();
  expect(await catalog.checkpointCount('legacy-upgrade-batch')).toBe(0);
  expect(await catalog.mappingFor('legacy-upgrade', 'legacy-plan')).toBeNull();
  expect(await catalog.evidenceFor('legacy-upgrade-scope')).toEqual([
    { sourceValue: 'legacy-value' },
  ]);
});

test('ambient PostgreSQL session options cannot change the owned upgrade schema', async () => {
  const child = Bun.spawn(
    [
      process.execPath,
      '--no-env-file',
      '-e',
      `const seam = await import('@odoo/pkg-db/migration-fixture');
       const grant = await seam.createLegacyEvidenceFixture();
       try {
         const rows = await seam.readMigrationCatalog(grant).evidenceFor('legacy-upgrade-scope');
         if (rows.length !== 1 || rows[0]?.sourceValue !== 'legacy-value') process.exitCode = 1;
         const drift = await seam.checkMigrationDrift(grant);
         if (drift.status !== 0) process.exitCode = 1;
       } finally {
         await seam.stopMigrationFixture(grant);
       }`,
    ],
    {
      cwd: fileURLToPath(new URL('..', import.meta.url)),
      env: {
        HOME: process.env.HOME ?? '',
        PATH: process.env.PATH ?? '',
        TMPDIR: process.env.TMPDIR ?? '/tmp/opencode',
        PGOPTIONS: '-c default_transaction_read_only=on -c search_path=nonexistent',
        PGSSLMODE: 'verify-full',
        PGSSLNEGOTIATION: 'direct',
        PGCLIENT_ENCODING: 'LATIN1',
        PGCHANNELBINDING: 'require',
        DATABASE_URL: 'postgresql://ambient:ambient@127.0.0.1:1/ambient',
      },
      stdout: 'pipe',
      stderr: 'pipe',
    },
  );
  const output = await Promise.all([
    child.exited,
    new Response(child.stderr).text(),
    new Response(child.stdout).text(),
  ]);
  expect({ status: output[0], stderr: output[1] }).toEqual({
    status: 0,
    stderr: '',
  });
}, 60_000);
