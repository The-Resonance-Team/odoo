import { Client } from 'pg';
import { testDatabaseUrl } from './test-database';
import { historyThrough, migrationSql } from './migration-history';

// Runs `run` against a throwaway schema holding every pinned migration up to
// and including `cutoff`; the schema is always dropped afterwards.
export async function withHistory(
  prefix: string,
  cutoff: string,
  run: (client: Client) => Promise<void>,
) {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  const schema = `${prefix}_${crypto.randomUUID().replaceAll('-', '')}`;
  let created = false;
  await client.connect();
  try {
    await client.query(`CREATE SCHEMA "${schema}"`);
    created = true;
    await client.query(`SET search_path TO "${schema}", public`);
    const scripts = await Promise.all(historyThrough(cutoff).map((name) => migrationSql(name)));
    await scripts.reduce(async (prior, sql) => {
      await prior;
      await client.query(sql);
    }, Promise.resolve());
    await run(client);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    if (created) await dropSchema(client, schema);
    await client.end();
  }
}

// DROP SCHEMA ... CASCADE takes one lock per table, index and constraint in a single transaction. With the full
// migration history that exceeds the default `max_locks_per_transaction` (64) times `max_connections` (100) of a
// stock PostgreSQL, so the tables are dropped one transaction each first.
async function dropSchema(client: Client, schema: string) {
  const tables = (
    await client.query<{ relname: string }>(
      `SELECT c.relname FROM pg_class c WHERE c.relnamespace = $1::regnamespace AND c.relkind IN ('r', 'p')
         AND NOT c.relispartition ORDER BY c.relname`,
      [`"${schema}"`],
    )
  ).rows;
  await tables.reduce(async (prior, { relname }) => {
    await prior;
    await client.query(`DROP TABLE IF EXISTS "${schema}"."${relname}" CASCADE`);
  }, Promise.resolve());
  await client.query(`DROP SCHEMA "${schema}" CASCADE`);
}

// Runs `run` inside a transaction on the fully migrated test database and
// always rolls back.
export async function inRolledBackTransaction(run: (client: Client) => Promise<void>) {
  const client = new Client({
    connectionString: testDatabaseUrl(process.env.SCHEMA_TEST_DATABASE_URL),
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    await run(client);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    await client.end();
  }
}

// Executes one statement inside a savepoint and returns its SQLSTATE, or null
// when it succeeded. Lets a test probe several rejections in one transaction.
export async function sqlState(client: Client, sql: string): Promise<string | null> {
  await client.query('SAVEPOINT probe');
  try {
    await client.query(sql);
    await client.query('RELEASE SAVEPOINT probe');
    return null;
  } catch (error) {
    await client.query('ROLLBACK TO SAVEPOINT probe');
    return (error as { code?: string }).code ?? 'unknown';
  }
}
