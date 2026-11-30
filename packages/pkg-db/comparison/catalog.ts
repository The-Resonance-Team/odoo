/** Fixed catalog-only reads inside a read-only transaction. No business row is ever selected. */

import { SQL } from 'bun';
import { validateTarget } from './config';

type TargetInput = Parameters<typeof validateTarget>[0];
type FactoryOptions = Parameters<typeof validateTarget>[1];

export const CATALOG_QUERY_SET = 'pg-catalog-2026-11-v1';

/** The only operations a catalog session can perform. No SQL text crosses this seam. */
export type CatalogStatement =
  | 'begin'
  | 'version'
  | 'tables'
  | 'columns'
  | 'constraints'
  | 'rollback';

export interface QueryResultLike {
  readonly rows: ReadonlyArray<Record<string, unknown>>;
}

export interface CatalogSession {
  run(id: CatalogStatement): Promise<QueryResultLike>;
}

export interface CatalogConnection {
  readonly session: CatalogSession;
  close(): Promise<void>;
}

export type SessionFactory = (target: TargetInput) => Promise<CatalogConnection>;

export interface TableMeta {
  readonly schema: string;
  readonly name: string;
  readonly kind: string;
}

export interface ColumnMeta {
  readonly schema: string;
  readonly table: string;
  readonly name: string;
  readonly dataType: string;
  readonly notNull: boolean;
}

export interface ConstraintMeta {
  readonly schema: string;
  readonly table: string;
  readonly name: string;
  readonly kind: string;
  readonly definition: string;
}

export interface CatalogSnapshot {
  readonly serverVersion: string;
  readonly database: string;
  readonly querySet: string;
  readonly tables: ReadonlyArray<TableMeta>;
  readonly columns: ReadonlyArray<ColumnMeta>;
  readonly constraints: ReadonlyArray<ConstraintMeta>;
}

const SKIP_SCHEMAS = `n.nspname NOT IN ('pg_catalog','information_schema')
      AND n.nspname NOT LIKE 'pg_toast%' AND n.nspname NOT LIKE 'pg_temp%'`;

const CATALOG_SQL = {
  version: `SELECT current_setting('server_version') AS version,
    current_database() AS database`,
  tables: `SELECT n.nspname AS schema, c.relname AS name, c.relkind::text AS kind
    FROM pg_catalog.pg_class c
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind IN ('r','p','v','m') AND ${SKIP_SCHEMAS}
    ORDER BY n.nspname, c.relname`,
  columns: `SELECT n.nspname AS schema, c.relname AS table, a.attname AS name,
    pg_catalog.format_type(a.atttypid, a.atttypmod) AS data_type, a.attnotnull AS not_null
    FROM pg_catalog.pg_attribute a
    JOIN pg_catalog.pg_class c ON c.oid = a.attrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE a.attnum > 0 AND NOT a.attisdropped AND c.relkind IN ('r','p','v','m')
      AND ${SKIP_SCHEMAS}
    ORDER BY n.nspname, c.relname, a.attnum`,
  constraints: `SELECT n.nspname AS schema, c.relname AS table, con.conname AS name,
    con.contype::text AS kind, pg_catalog.pg_get_constraintdef(con.oid) AS definition
    FROM pg_catalog.pg_constraint con
    JOIN pg_catalog.pg_class c ON c.oid = con.conrelid
    JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
    WHERE con.contype IN ('p','u','f') AND ${SKIP_SCHEMAS}
    ORDER BY n.nspname, c.relname, con.conname`,
} as const;

const STATEMENTS: Record<CatalogStatement, string> = {
  begin: 'BEGIN TRANSACTION READ ONLY ISOLATION LEVEL REPEATABLE READ',
  version: CATALOG_SQL.version,
  tables: CATALOG_SQL.tables,
  columns: CATALOG_SQL.columns,
  constraints: CATALOG_SQL.constraints,
  rollback: 'ROLLBACK',
};

/** The transaction is read-only before the first catalog query and always rolled back. */
async function withReadOnly<T>(
  session: CatalogSession,
  work: (tx: CatalogSession) => Promise<T>,
): Promise<T> {
  await session.run('begin');
  try {
    const value = await work(session);
    await session.run('rollback');
    return value;
  } catch (error) {
    try {
      await session.run('rollback');
    } catch {
      // Preserve the original failure; the connection is closed by the caller.
    }
    throw error;
  }
}

/**
 * Bun-first (team rule 15): the native SQL client covers explicit per-target
 * options, a reserved connection for transaction isolation and read-only
 * transactions. Every setting is passed explicitly, so ambient PG* variables
 * cannot select a target or credential. The session exposes only statement
 * ids; arbitrary SQL can never reach unsafe().
 */
export function createCatalogSessionFactory(options: FactoryOptions = {}): SessionFactory {
  return async (target) => {
    // A structurally constructed target is revalidated before any connection.
    const checked = validateTarget(target, options);
    const client = new SQL({
      hostname: checked.host,
      port: checked.port,
      database: checked.database,
      username: checked.user,
      password: checked.password,
      connectionTimeout: 5,
      max: 1,
      connection: { application_name: 'odoo-schema-comparison' },
    });
    let reserved;
    try {
      reserved = await client.reserve();
    } catch (error) {
      await client.close().catch(() => {});
      throw error;
    }
    try {
      return {
        session: {
          run: async (id) => {
            const statement = Object.hasOwn(STATEMENTS, id) ? STATEMENTS[id] : undefined;
            if (statement === undefined) {
              throw new Error('Catalog session rejects statements outside the fixed allowlist');
            }
            return {
              rows: (await reserved.unsafe(statement)) as ReadonlyArray<Record<string, unknown>>,
            };
          },
        },
        close: async () => {
          try {
            await reserved.release();
          } finally {
            await client.close();
          }
        },
      };
    } catch (error) {
      try {
        await reserved.release();
      } finally {
        await client.close().catch(() => {});
      }
      throw error;
    }
  };
}

async function rows(
  session: CatalogSession,
  id: CatalogStatement,
): Promise<ReadonlyArray<Record<string, unknown>>> {
  return (await session.run(id)).rows;
}

export async function readCatalog(
  factory: SessionFactory,
  target: TargetInput,
): Promise<CatalogSnapshot> {
  const connection = await factory(target);
  try {
    return await withReadOnly(connection.session, async (session) => {
      const versionRows = await rows(session, 'version');
      const tableRows = await rows(session, 'tables');
      const columnRows = await rows(session, 'columns');
      const constraintRows = await rows(session, 'constraints');
      return {
        serverVersion: String(versionRows[0]?.version ?? 'unknown'),
        database: String(versionRows[0]?.database ?? target.database),
        querySet: CATALOG_QUERY_SET,
        tables: tableRows.map((row) => ({
          schema: String(row.schema),
          name: String(row.name),
          kind: String(row.kind),
        })),
        columns: columnRows.map((row) => ({
          schema: String(row.schema),
          table: String(row.table),
          name: String(row.name),
          dataType: String(row.data_type),
          notNull: row.not_null === true,
        })),
        constraints: constraintRows.map((row) => ({
          schema: String(row.schema),
          table: String(row.table),
          name: String(row.name),
          kind: String(row.kind),
          definition: String(row.definition),
        })),
      };
    });
  } finally {
    await connection.close();
  }
}
