import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Temporary codemod: delete when the split type-only imports land on main.
const testsDir = 'packages/pkg-db/tests';

const MIXED_IMPORT =
  "import { connectTestClient, disconnectTestClient, type TestPrisma } from './test-client';";
const VALUE_IMPORT = "import { connectTestClient, disconnectTestClient } from './test-client';";
const TYPE_IMPORT = "import type { TestPrisma } from './test-client';";
const TESTDB_IMPORT = "import { testDatabaseUrl } from './test-database';";
const DECLARATION = 'let prisma: TestPrisma;';
const CONNECT = 'prisma = connectTestClient();';
const DISCONNECT = 'await disconnectTestClient(prisma);';

// Every target must already own one migrated bootstrap. `extraTestDbUrlCalls`
// counts raw-pg clients that must keep the URL guard import.
const EXPECTED: Readonly<Record<string, { extraTestDbUrlCalls: number }>> = {
  'access-rules.integration.ts': { extraTestDbUrlCalls: 0 },
  'actions.integration.ts': { extraTestDbUrlCalls: 0 },
  'attachments.integration.ts': { extraTestDbUrlCalls: 0 },
  'base-locale-banking.integration.ts': { extraTestDbUrlCalls: 0 },
  'base-role-metadata.integration.ts': { extraTestDbUrlCalls: 1 },
  'base-sequences.integration.ts': { extraTestDbUrlCalls: 0 },
  'country-code.integration.ts': { extraTestDbUrlCalls: 0 },
  'cron.integration.ts': { extraTestDbUrlCalls: 0 },
  'embedded-actions-defaults.integration.ts': { extraTestDbUrlCalls: 0 },
  'mail-activity-repair.integration.ts': { extraTestDbUrlCalls: 0 },
  'mail-foundation.integration.ts': { extraTestDbUrlCalls: 0 },
  'mail-notification-activity.integration.ts': { extraTestDbUrlCalls: 0 },
  'menus-filters-exports.integration.ts': { extraTestDbUrlCalls: 0 },
  'move-line-consume-direction.integration.ts': { extraTestDbUrlCalls: 0 },
  'package-quant.integration.ts': { extraTestDbUrlCalls: 0 },
  'product-attributes.integration.ts': { extraTestDbUrlCalls: 0 },
  'product-catalog.integration.ts': { extraTestDbUrlCalls: 0 },
  'product-pricing.integration.ts': { extraTestDbUrlCalls: 0 },
  'sales-team-tag-constraint.integration.ts': { extraTestDbUrlCalls: 0 },
  'sales-team.integration.ts': { extraTestDbUrlCalls: 0 },
  'schema.integration.ts': { extraTestDbUrlCalls: 0 },
  'stock-movement-catalog.integration.ts': { extraTestDbUrlCalls: 0 },
  'stock-movement-uniqueness.integration.ts': { extraTestDbUrlCalls: 0 },
  'stock-movement.integration.ts': { extraTestDbUrlCalls: 0 },
  'stock.integration.ts': { extraTestDbUrlCalls: 0 },
  'technical-metadata.integration.ts': { extraTestDbUrlCalls: 0 },
  'technical-reference-data.integration.ts': { extraTestDbUrlCalls: 0 },
  'units.integration.ts': { extraTestDbUrlCalls: 0 },
  'utm.integration.ts': { extraTestDbUrlCalls: 0 },
  'views.integration.ts': { extraTestDbUrlCalls: 0 },
  'warehouse.integration.ts': { extraTestDbUrlCalls: 0 },
};

function count(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

function expectCount(actual: number, expected: number, label: string): void {
  if (actual !== expected) throw new Error(`${label}: expected ${expected}, found ${actual}`);
}

function expectBootstrap(name: string, text: string): void {
  expectCount(count(text, MIXED_IMPORT), 1, `${name}: mixed client import`);
  expectCount(count(text, VALUE_IMPORT), 0, `${name}: already split value import`);
  expectCount(count(text, TYPE_IMPORT), 0, `${name}: already split type import`);
  expectCount(count(text, DECLARATION), 1, `${name}: client declaration`);
  expectCount(count(text, CONNECT), 1, `${name}: connect`);
  expectCount(count(text, DISCONNECT), 1, `${name}: disconnect`);
  const extra = EXPECTED[name]?.extraTestDbUrlCalls ?? 0;
  expectCount(count(text, TESTDB_IMPORT), extra ? 1 : 0, `${name}: URL guard import`);
  expectCount(count(text, 'testDatabaseUrl('), extra, `${name}: URL guard calls`);
}

function rewrite(name: string, before: string): string {
  if (!EXPECTED[name]) throw new Error(`Unexpected target: ${name}`);
  expectBootstrap(name, before);
  return before.replace(MIXED_IMPORT, `${VALUE_IMPORT}\n${TYPE_IMPORT}`);
}

function plan(): Map<string, string> {
  const files = readdirSync(testsDir).filter((name) => name.endsWith('.integration.ts'));
  const targets = files.filter((name) => name in EXPECTED);
  expectCount(targets.length, Object.keys(EXPECTED).length, 'target files');
  const result = new Map<string, string>();
  for (const name of targets) {
    result.set(name, rewrite(name, readFileSync(`${testsDir}/${name}`, 'utf8')));
  }
  return result;
}

function check(): void {
  const files = readdirSync(testsDir).filter((name) => name.endsWith('.integration.ts'));
  const targets = files.filter((name) => name in EXPECTED);
  expectCount(targets.length, Object.keys(EXPECTED).length, 'target files');
  for (const name of files) {
    const text = readFileSync(`${testsDir}/${name}`, 'utf8');
    if (name in EXPECTED) {
      expectCount(count(text, MIXED_IMPORT), 0, `${name}: mixed import remains`);
      expectCount(count(text, VALUE_IMPORT), 1, `${name}: split value import`);
      expectCount(count(text, TYPE_IMPORT), 1, `${name}: split type import`);
      expectCount(count(text, DECLARATION), 1, `${name}: client declaration`);
      expectCount(count(text, CONNECT), 1, `${name}: connect`);
      expectCount(count(text, DISCONNECT), 1, `${name}: disconnect`);
      const extra = EXPECTED[name]?.extraTestDbUrlCalls ?? 0;
      expectCount(count(text, TESTDB_IMPORT), extra ? 1 : 0, `${name}: URL guard import`);
      expectCount(count(text, 'testDatabaseUrl('), extra, `${name}: URL guard calls`);
    } else {
      expectCount(count(text, VALUE_IMPORT), 0, `${name}: untouched file got helper import`);
      expectCount(count(text, TYPE_IMPORT), 0, `${name}: untouched file got type import`);
    }
  }
}

const mode = process.argv[2];
if (mode === '--dry-run') {
  const changes = plan();
  process.stdout.write(`Validated ${changes.size} import-style rewrites.\n`);
} else if (mode === '--write') {
  const changes = plan();
  for (const [name, after] of changes) writeFileSync(`${testsDir}/${name}`, after);
  process.stdout.write(`Rewrote ${changes.size} import-style rewrites.\n`);
} else if (mode === '--check') {
  check();
  process.stdout.write(`Checked ${Object.keys(EXPECTED).length} split test-client imports.\n`);
} else {
  throw new Error('Use --dry-run, --write, or --check');
}
