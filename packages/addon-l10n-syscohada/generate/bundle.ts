/**
 * One-off generator for the OHADA (l10n_syscohada) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_syscohada template
 * sources and emits lib/bundle.json. Run from anywhere:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-syscohada/generate/bundle.ts
 *
 * ODOO_OLD defaults to ../odoo-old next to the repository root.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_syscohada/data/template/account.account-syscohada.csv
 *   addons/l10n_syscohada/data/template/account.account-syscebnl.csv
 *   addons/l10n_syscohada/data/template/account.account.group-syscebnl.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1400): empty values are
 * skipped, booleans go through ast.literal_eval, char fields are stripped and
 * name@fr is kept as the French translation. No row has nested (/ or /)
 * columns.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_syscohada');
const outFile = resolve(generatorDir, '../lib/bundle.json');

// code_digits of both chart templates (template_syscohada.py:12, template_syscebnl.py:13).
const CODE_DIGITS = 6;

interface TranslatedText {
  readonly en_US: string;
  readonly fr_FR?: string;
}

interface AccountDefinition {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly code: string;
  readonly accountType: string;
  readonly reconcile: boolean;
  readonly nonTrade: boolean | null;
}

interface AccountGroupDefinition {
  readonly xmlid: string;
  readonly codePrefixStart: string;
  readonly codePrefixEnd: string | null;
  readonly name: TranslatedText;
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

const translated = (en: string, fr: string): TranslatedText =>
  fr ? { en_US: en, fr_FR: fr } : { en_US: en };

// ast.literal_eval on the boolean column values Odoo's CSV loader accepts.
const boolOf = (value: string): boolean => value === 'True';
const nullableBoolOf = (value: string): boolean | null => (value === '' ? null : boolOf(value));

const accountRows = (rows: readonly Record<string, string>[]): AccountDefinition[] =>
  rows.map((row) => ({
    xmlid: row['id'] ?? '',
    name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
    code: (row['code'] ?? '').trim(),
    accountType: row['account_type'] ?? '',
    reconcile: boolOf(row['reconcile'] ?? ''),
    nonTrade: nullableBoolOf(row['non_trade'] ?? ''),
  }));

const groupRows = (rows: readonly Record<string, string>[]): AccountGroupDefinition[] =>
  rows.map((row) => ({
    xmlid: row['id'] ?? '',
    codePrefixStart: (row['code_prefix_start'] ?? '').trim(),
    // Empty cells are dropped by _parse_csv, so Odoo keeps its NULL/default.
    codePrefixEnd: row['code_prefix_end'] ? row['code_prefix_end'].trim() : null,
    name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
  }));

function assertUnique<T>(rows: readonly T[], key: (row: T) => string, label: string): void {
  const seen = new Set<string>();
  for (const row of rows) {
    const value = key(row);
    if (!value) throw new Error(`${label}: empty value`);
    if (seen.has(value)) throw new Error(`${label}: duplicate ${value}`);
    seen.add(value);
  }
}

function assertChartFacts(label: string, accounts: readonly AccountDefinition[]): void {
  assertUnique(accounts, (row) => row.xmlid, `${label} xmlid`);
  assertUnique(accounts, (row) => row.code, `${label} code`);
  assertUnique(accounts, (row) => row.code.padEnd(CODE_DIGITS, '0'), `${label} padded code`);
  for (const row of accounts) {
    if (!/^[0-9]+$/.test(row.code)) throw new Error(`${label}: non-numeric code ${row.code}`);
    if (!row.accountType) throw new Error(`${label}: missing account_type on ${row.xmlid}`);
    if (!row.name.en_US) throw new Error(`${label}: missing name on ${row.xmlid}`);
  }
}

const syscohadaAccounts = accountRows(await readCsv('data/template/account.account-syscohada.csv'));
const syscebnlAccounts = accountRows(await readCsv('data/template/account.account-syscebnl.csv'));
const syscebnlAccountGroups = groupRows(
  await readCsv('data/template/account.account.group-syscebnl.csv'),
);

assertChartFacts('syscohada', syscohadaAccounts);
assertChartFacts('syscebnl', syscebnlAccounts);
assertUnique(syscebnlAccountGroups, (row) => row.xmlid, 'syscebnl account group xmlid');
for (const group of syscebnlAccountGroups) {
  if (!group.codePrefixStart) throw new Error(`empty code_prefix_start on ${group.xmlid}`);
  if (group.codePrefixEnd !== null) {
    throw new Error(`unexpected code_prefix_end on ${group.xmlid}: ${group.codePrefixEnd}`);
  }
}

const counts = {
  syscohadaAccounts: syscohadaAccounts.length,
  syscebnlAccounts: syscebnlAccounts.length,
  syscebnlAccountGroups: syscebnlAccountGroups.length,
};
const expected: Record<keyof typeof counts, number> = {
  syscohadaAccounts: 1134,
  syscebnlAccounts: 453,
  syscebnlAccountGroups: 91,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = { syscohadaAccounts, syscebnlAccounts, syscebnlAccountGroups };
await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
