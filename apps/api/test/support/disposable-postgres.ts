import { EXPECTED_MIGRATIONS, historyThrough, migrationSql } from '@odoo/pkg-db/migration-fixture';
import { Client } from 'pg';

/**
 * Read and validate a loopback PostgreSQL admin URL from the environment.
 * Fails closed when the variable is absent, is not a PostgreSQL URL, or does
 * not point at loopback: an integration harness must never touch another
 * server.
 */
export function adminUrlFromEnv(variable: string): URL {
  const raw = process.env[variable];
  if (!raw) throw new Error(`${variable} is required`);
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${variable} is not a valid URL`);
  }
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.search ||
    url.hash
  ) {
    throw new Error(`${variable} must be a loopback PostgreSQL URL without options`);
  }
  return url;
}

export interface DisposablePostgres {
  readonly admin: Client;
  readonly client: Client;
  readonly dbName: string;
  readonly testUrl: URL;
  cleanup: () => Promise<void>;
}

/**
 * Create one uniquely named disposable database on the admin server and
 * replay the full migration history into it through the public
 * '@odoo/pkg-db/migration-fixture' entry. The name is
 * `<prefix>_<32 hex uuid>`, so parallel runs never collide; cleanup closes the
 * database connection, terminates any leftover backends and drops it.
 */
export async function createDisposablePostgres(
  prefix: string,
  adminUrl: URL,
): Promise<DisposablePostgres> {
  if (!/^[a-z][a-z0-9]*$/.test(prefix)) throw new Error('unsafe test database prefix');
  const dbName = `${prefix}_${crypto.randomUUID().replaceAll('-', '')}`;
  if (!new RegExp(`^${prefix}_[0-9a-f]{32}$`).test(dbName)) {
    throw new Error('unsafe test database name');
  }
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  let client: Client | undefined;
  try {
    await admin.query(`CREATE DATABASE "${dbName}"`);
    const testUrl = new URL(adminUrl);
    testUrl.pathname = `/${dbName}`;
    testUrl.search = '';
    testUrl.hash = '';
    client = new Client({ connectionString: testUrl.toString() });
    await client.connect();

    const lastMigration = EXPECTED_MIGRATIONS[EXPECTED_MIGRATIONS.length - 1]!;
    const scripts = await Promise.all(
      historyThrough(lastMigration).map((name) => migrationSql(name)),
    );
    await scripts.reduce(async (prior, sql) => {
      await prior;
      await client!.query(sql);
    }, Promise.resolve());

    const db = client;
    return {
      admin,
      client: db,
      dbName,
      testUrl,
      cleanup: async () => {
        await db.end().catch(() => undefined);
        await admin
          .query(
            `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
             WHERE datname = $1 AND pid <> pg_backend_pid()`,
            [dbName],
          )
          .catch(() => undefined);
        await admin.query(`DROP DATABASE IF EXISTS "${dbName}"`).catch(() => undefined);
        await admin.end().catch(() => undefined);
      },
    };
  } catch (error) {
    await client?.end().catch(() => undefined);
    await admin.query(`DROP DATABASE IF EXISTS "${dbName}"`).catch(() => undefined);
    await admin.end().catch(() => undefined);
    throw error;
  }
}

/** Run one seed `INSERT ... RETURNING id` and read its id as a bigint. */
export async function insertId(db: Client, sql: string, params: unknown[] = []): Promise<bigint> {
  return BigInt((await db.query<{ id: string }>(sql, params)).rows[0]!.id);
}
