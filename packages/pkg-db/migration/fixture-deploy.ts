import { fileURLToPath } from 'node:url';
import { MigrationOwnershipError, MigrationPreflightError } from './errors';
import { docker, dockerEnv, runPrisma } from './fixture-docker';

const PACKAGE_ROOT = fileURLToPath(new URL('..', import.meta.url));

export function fixtureUrl(database: string, password: string): string {
  const url = new URL(`postgresql://postgres@127.0.0.1:5432/${database}`);
  url.password = password;
  url.searchParams.set('host', '/fixture/socket');
  url.searchParams.set('schema', 'public');
  return url.toString();
}

export function createFixtureDatabase(containerId: string, database: string): void {
  if (!/^odoo_(?:migration_fixture|shadow_[0-9a-f]{12})$/.test(database)) {
    throw new MigrationOwnershipError('fixture database name is invalid');
  }
  docker(['exec', containerId, 'createdb', '-h', '/fixture/socket', '-U', 'postgres', database]);
}

export function applyMigrations(containerId: string, database: string, password: string): void {
  const result = runPrisma(
    containerId,
    ['migrate', 'deploy'],
    {
      ...dockerEnv(),
      DATABASE_URL: fixtureUrl(database, password),
      SHADOW_DATABASE_URL: 'postgresql://stub:stub@127.0.0.1:1/stub_shadow',
    },
    PACKAGE_ROOT,
  );
  if (result.status !== 0) {
    throw new MigrationPreflightError('could not apply migrations to the owned fixture');
  }
}
