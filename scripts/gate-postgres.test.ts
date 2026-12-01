import { describe, expect, test } from 'bun:test';
import { prepareGateDatabases, waitForGatePostgres, type PostgresAdmin } from './gate-postgres';

function clock(delays: number[]) {
  return {
    async sleep(ms: number) {
      delays.push(ms);
    },
  };
}

describe('gate Postgres readiness', () => {
  test('requires two consecutive successes and pauses two seconds between them', async () => {
    const queries: string[] = [];
    const delays: number[] = [];
    let calls = 0;
    const db: PostgresAdmin = {
      async query(_database, sql) {
        calls += 1;
        queries.push(sql);
        if (calls === 1) throw new Error('starting up');
        return [{ server_version: '19.0' }];
      },
    };

    await waitForGatePostgres(db, clock(delays));

    expect(queries).toEqual(['SELECT 1', 'SELECT 1', 'SELECT 1']);
    expect(delays).toEqual([1000, 2000]);
  });

  test('resets after a failed second check', async () => {
    const delays: number[] = [];
    let calls = 0;
    const db: PostgresAdmin = {
      async query() {
        calls += 1;
        if (calls === 2) throw new Error('restart');
        return [];
      },
    };

    await waitForGatePostgres(db, clock(delays));

    expect(calls).toBe(4);
    expect(delays).toEqual([2000, 1000, 2000]);
  });

  test('fails when the database never stays up', async () => {
    const db: PostgresAdmin = {
      async query() {
        throw new Error('down');
      },
    };

    await expect(waitForGatePostgres(db, clock([]), 2)).rejects.toThrow(/postgres-ready/);
  });
});

describe('gate databases', () => {
  test('creates the gate and shadow databases and returns the server version', async () => {
    const statements: string[] = [];
    const db: PostgresAdmin = {
      async query(_database, sql) {
        statements.push(sql);
        return [{ server_version: '19.1' }];
      },
    };

    await expect(prepareGateDatabases(db)).resolves.toBe('19.1');
    expect(statements).toEqual([
      'SHOW server_version',
      'CREATE DATABASE odoo_test_gate',
      'CREATE DATABASE odoo_shadow',
    ]);
  });
});
