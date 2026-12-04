import { expect } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { Client } from 'pg';
import { EXPECTED_MIGRATIONS, migrationSql } from './migration-history';
import { replayDatabaseUrl } from './test-database';
import {
  assertFailureRollback,
  assertRows,
  cloneTables,
  column,
  insertRows,
  quoteIdent,
  rowId,
  secretChanges,
  secretSuffix,
  setSearchPath,
  valueFor,
} from './secret-ciphertext-upgrade-helpers';

function sourceRoot(): URL {
  return new URL('../prisma/models/', import.meta.url);
}

function markedColumns(): number {
  let count = 0;
  const walk = (dir: URL) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const child = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
      if (entry.isDirectory()) walk(child);
      else if (entry.name.endsWith('.prisma')) {
        count += readFileSync(child, 'utf8')
          .split('\n')
          .filter(
            (line) => line.includes('ciphertext (ADR 0009)') && /\s(String|Bytes)\??\s/.test(line),
          ).length;
      }
    }
  };
  walk(sourceRoot());
  return count;
}

export async function dropSchema(client: Client, schema: string): Promise<void> {
  const tables = await client.query<{ relname: string }>(
    "SELECT c.relname FROM pg_class c WHERE c.relnamespace = $1::regnamespace AND c.relkind IN ('r', 'p')",
    [schema],
  );
  await tables.rows.reduce(async (prior, table) => {
    await prior;
    await client.query(
      'DROP TABLE IF EXISTS ' + quoteIdent(schema) + '.' + quoteIdent(table.relname) + ' CASCADE',
    );
  }, Promise.resolve());
  await client.query('DROP SCHEMA IF EXISTS ' + quoteIdent(schema) + ' CASCADE');
}
export async function runSecretUpgradeMatrix(): Promise<void> {
  expect(markedColumns()).toBe(118);
  const secretMigrations = EXPECTED_MIGRATIONS.filter((name) => name.endsWith(secretSuffix));
  expect(secretMigrations).toHaveLength(71);
  const client = new Client({
    connectionString: replayDatabaseUrl(process.env.SCHEMA_REPLAY_DATABASE_URL),
  });
  await client.connect();
  const base = 'secret_history_' + crypto.randomUUID().replaceAll('-', '');
  await client.query('CREATE SCHEMA ' + quoteIdent(base));
  try {
    await setSearchPath(client, base);
    await EXPECTED_MIGRATIONS.reduce(async (prior, name) => {
      await prior;
      const sql = await migrationSql(name);
      if (!name.endsWith(secretSuffix)) {
        await client.query(sql);
        return;
      }
      const changes = secretChanges(sql);
      const target = 'secret_probe_' + name.replaceAll(/[^A-Za-z0-9_]/g, '_').slice(0, 45);
      await client.query('BEGIN');
      try {
        await cloneTables(client, base, target, changes);
        const rows = await insertRows(client, target, changes);
        await setSearchPath(client, target);
        await client.query(sql);
        await changes.reduce(async (changePrior, change) => {
          await changePrior;
          const type = await column(client, target, change);
          if (change.table !== 'IapAccount' || change.column !== 'account_token') return;
          await client.query(
            'UPDATE ' +
              quoteIdent(target) +
              '.' +
              quoteIdent(change.table) +
              ' SET ' +
              quoteIdent(change.column) +
              ' = $1 WHERE "__fixture_marker" = $2',
            [valueFor(type), rowId(rows, change.table, 0)],
          );
        }, Promise.resolve());
        await assertRows(client, target, changes, rows);
      } finally {
        await client.query('ROLLBACK').catch(() => undefined);
      }
      await changes.reduce(async (priorProbe, change) => {
        await priorProbe;
        await assertFailureRollback(client, base, target + '_bad', sql, changes, change);
      }, Promise.resolve());
      await setSearchPath(client, base);
      await client.query(sql);
    }, Promise.resolve());
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    await dropSchema(client, base).catch(() => undefined);
    await client.end();
  }
}
