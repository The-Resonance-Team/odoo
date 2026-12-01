import { expect } from 'bun:test';
import { Client } from 'pg';

export const envelope = 'enc:v1:k1:' + 'A'.repeat(38);
export const secretSuffix = '__z_secret_ciphertext';

type Change = { table: string; column: string; constraint: string };
type Column = { data_type: string; udt_name: string; character_maximum_length: number | null };
type Row = number;

export function quoteIdent(value: string): string {
  if (!/^[A-Za-z0-9_]+$/.test(value)) throw new Error('Unexpected SQL identifier');
  return '"' + value + '"';
}

export function secretChanges(sql: string): Change[] {
  const changes: Change[] = [];
  const statements = /ALTER TABLE "([^"]+)" ADD CONSTRAINT "([^"]+)" CHECK \(([\s\S]*?)\);/g;
  for (const match of sql.matchAll(statements)) {
    const columnMatch = match[3].match(/(?:"([^"]+)"|([A-Za-z_][A-Za-z0-9_]*))\s+IS NULL/);
    if (!columnMatch) throw new Error('Secret check has no nullable column');
    changes.push({
      table: match[1],
      constraint: match[2],
      column: columnMatch[1] ?? columnMatch[2],
    });
  }
  if (changes.length === 0) throw new Error('Secret migration has no checks');
  return changes;
}

export async function column(client: Client, schema: string, change: Change): Promise<Column> {
  const result = await client.query<Column>(
    'SELECT data_type, udt_name, character_maximum_length FROM information_schema.columns ' +
      'WHERE table_schema = $1 AND table_name = $2 AND column_name = $3',
    [schema, change.table, change.column],
  );
  const value = result.rows[0];
  if (!value) throw new Error('Secret column is absent from predecessor history');
  return value;
}

export function valueFor(type: Column): string | Buffer {
  return type.udt_name === 'bytea' ? Buffer.from(envelope, 'ascii') : envelope;
}

export function plainValue(type: Column): string | Buffer {
  return type.udt_name === 'bytea' ? Buffer.from('plaintext', 'ascii') : 'plaintext';
}

export function needsTypeWidening(change: Change, type: Column): boolean {
  return (
    change.table === 'IapAccount' &&
    change.column === 'account_token' &&
    type.character_maximum_length === 43
  );
}

export function rowId(rows: Map<string, Row[]>, table: string, index: number): Row {
  const value = rows.get(table)?.[index];
  if (!value) throw new Error('Fixture row was not created');
  return value;
}

export async function setSearchPath(client: Client, schema: string): Promise<void> {
  await client.query('SET search_path TO ' + quoteIdent(schema) + ', public');
}

export async function cloneTables(
  client: Client,
  source: string,
  target: string,
  changes: Change[],
): Promise<void> {
  const tables = [...new Set(changes.map((change) => change.table))];
  await client.query('CREATE SCHEMA ' + quoteIdent(target));
  await tables.reduce(async (prior, table) => {
    await prior;
    await client.query(
      'CREATE TABLE ' +
        quoteIdent(target) +
        '.' +
        quoteIdent(table) +
        ' (LIKE ' +
        quoteIdent(source) +
        '.' +
        quoteIdent(table) +
        ' INCLUDING DEFAULTS INCLUDING IDENTITY INCLUDING GENERATED)',
    );
    const columns = await client.query<{ name: string }>(
      'SELECT attname AS name FROM pg_attribute WHERE attrelid = $1::regclass ' +
        "AND attnum > 0 AND NOT attisdropped AND attnotnull AND attidentity = '' AND attgenerated = ''",
      [quoteIdent(target) + '.' + quoteIdent(table)],
    );
    await columns.rows.reduce(async (columnPrior, { name }) => {
      await columnPrior;
      await client.query(
        'ALTER TABLE ' +
          quoteIdent(target) +
          '.' +
          quoteIdent(table) +
          ' ALTER COLUMN ' +
          quoteIdent(name) +
          ' DROP NOT NULL',
      );
    }, Promise.resolve());
    await client.query(
      'ALTER TABLE ' +
        quoteIdent(target) +
        '.' +
        quoteIdent(table) +
        ' ADD COLUMN "__fixture_marker" INTEGER',
    );
  }, Promise.resolve());
}

export async function insertRows(
  client: Client,
  target: string,
  changes: Change[],
): Promise<Map<string, Row[]>> {
  const rows = new Map<string, Row[]>();
  await [...new Set(changes.map((change) => change.table))].reduce(async (prior, table) => {
    await prior;
    const first = await client.query<{ ctid: string }>(
      'INSERT INTO ' +
        quoteIdent(target) +
        '.' +
        quoteIdent(table) +
        ' DEFAULT VALUES RETURNING ctid',
    );
    const second = await client.query<{ ctid: string }>(
      'INSERT INTO ' +
        quoteIdent(target) +
        '.' +
        quoteIdent(table) +
        ' DEFAULT VALUES RETURNING ctid',
    );
    await client.query(
      'UPDATE ' +
        quoteIdent(target) +
        '.' +
        quoteIdent(table) +
        ' SET "__fixture_marker" = $1 WHERE ctid = $2::tid',
      [1, first.rows[0].ctid],
    );
    await client.query(
      'UPDATE ' +
        quoteIdent(target) +
        '.' +
        quoteIdent(table) +
        ' SET "__fixture_marker" = $1 WHERE ctid = $2::tid',
      [2, second.rows[0].ctid],
    );
    rows.set(table, [1, 2]);
  }, Promise.resolve());
  await changes.reduce(async (prior, change) => {
    await prior;
    const type = await column(client, target, change);
    if (needsTypeWidening(change, type)) return;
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
  return rows;
}

export async function assertRows(
  client: Client,
  target: string,
  changes: Change[],
  rows: Map<string, Row[]>,
): Promise<void> {
  await changes.reduce(async (prior, change) => {
    await prior;
    const type = await column(client, target, change);
    const result = await client.query<{ value: string | Buffer | null }>(
      'SELECT ' +
        quoteIdent(change.column) +
        ' AS value FROM ' +
        quoteIdent(target) +
        '.' +
        quoteIdent(change.table) +
        ' WHERE "__fixture_marker" = $1',
      [rowId(rows, change.table, 0)],
    );
    const nullResult = await client.query<{ value: string | Buffer | null }>(
      'SELECT ' +
        quoteIdent(change.column) +
        ' AS value FROM ' +
        quoteIdent(target) +
        '.' +
        quoteIdent(change.table) +
        ' WHERE "__fixture_marker" = $1',
      [rowId(rows, change.table, 1)],
    );
    const value = result.rows[0]?.value;
    const expected = valueFor(type);
    if (Buffer.isBuffer(expected))
      expect((value as Buffer).toString('hex')).toBe(expected.toString('hex'));
    else expect(value).toBe(expected);
    expect(nullResult.rows[0]?.value).toBeNull();
  }, Promise.resolve());
}

export async function assertFailureRollback(
  client: Client,
  source: string,
  target: string,
  sql: string,
  changes: Change[],
  first = changes[0],
): Promise<void> {
  await client.query('BEGIN');
  try {
    await cloneTables(client, source, target, changes);
    const rows = await insertRows(client, target, changes);
    const type = await column(client, target, first);
    await client.query(
      'UPDATE ' +
        quoteIdent(target) +
        '.' +
        quoteIdent(first.table) +
        ' SET ' +
        quoteIdent(first.column) +
        ' = $1 WHERE "__fixture_marker" = $2',
      [plainValue(type), rowId(rows, first.table, 0)],
    );
    await setSearchPath(client, target);
    await client.query('SAVEPOINT migration_probe');
    let error: { code?: string; constraint?: string } | undefined;
    try {
      await client.query(sql);
    } catch (caught) {
      error = caught as { code?: string; constraint?: string };
    }
    expect(error?.code).toBe('23514');
    expect(error?.constraint).toBe(first.constraint);
    await client.query('ROLLBACK TO SAVEPOINT migration_probe');
    const checks = await client.query<{ count: string }>(
      'SELECT count(*) FROM pg_constraint WHERE connamespace = $1::regnamespace AND conname = $2',
      [target, first.constraint],
    );
    expect(checks.rows[0]?.count).toBe('0');
    const unchanged = await client.query<{ value: string | Buffer | null }>(
      'SELECT ' +
        quoteIdent(first.column) +
        ' AS value FROM ' +
        quoteIdent(target) +
        '.' +
        quoteIdent(first.table) +
        ' WHERE "__fixture_marker" = $1',
      [rowId(rows, first.table, 0)],
    );
    const unchangedValue = unchanged.rows[0]?.value;
    if (unchangedValue === undefined) throw new Error('Fixture row disappeared');
    if (Buffer.isBuffer(plainValue(type)))
      expect((unchangedValue as Buffer).toString('hex')).toBe(
        (plainValue(type) as Buffer).toString('hex'),
      );
    else expect(unchangedValue).toBe(plainValue(type));
    const restored = await column(client, target, first);
    expect(restored.data_type).toBe(type.data_type);
    expect(restored.character_maximum_length).toBe(type.character_maximum_length);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
  }
}
