/**
 * One-off generator for the Kuwait (l10n_kw) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_kw template source
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-kw/generate/bundle.ts
 *
 * ODOO_OLD_ROOT overrides the default odoo-old location (sibling of the repo
 * root) when the reference checkout lives elsewhere.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_kw/data/template/account.account-kw.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1401): the id column is the
 * record xmlid, parent_id another xmlid, active/reconcile Odoo booleans, and
 * name@ar the Arabic translation of name. Empty values are skipped, exactly as
 * the ORM falls back to the field default (Arabic has no value for 7 rows).
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOldRoot = process.env['ODOO_OLD_ROOT'] ?? resolve(repoRoot, '../odoo-old');
const csvPath = resolve(odooOldRoot, 'addons/l10n_kw/data/template/account.account-kw.csv');
const outFile = resolve(generatorDir, '../lib/bundle.json');

/** RFC 4180 parser for the fully quoted Odoo CSV export. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') {
        cell += char;
      } else if (text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = false;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell.endsWith('\r') ? cell.slice(0, -1) : cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function boolOf(value: string, column: string): boolean {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  throw new Error('unexpected boolean ' + column + '=' + JSON.stringify(value));
}

function translated(en: string, ar: string): { en_US: string; ar?: string } {
  return ar === '' ? { en_US: en } : { en_US: en, ar };
}

const EXPECTED = {
  accountRows: 169,
  groupRows: 29,
  accounts: 140,
  reconciledAccounts: 6,
} as const;

function assertCount(name: keyof typeof EXPECTED, actual: number): void {
  const expected = EXPECTED[name];
  if (actual !== expected) {
    throw new Error('l10n_kw bundle drift: ' + name + ' is ' + actual + ', expected ' + expected);
  }
}

const parsed = parseCsv(await Bun.file(csvPath).text());
const header = parsed[0];
if (!header) throw new Error('empty CSV: ' + csvPath);
const records = parsed.slice(1).filter((row) => row.some((cell) => cell !== ''));
const rows = records.map((record) => {
  const byColumn: Record<string, string> = {};
  header.forEach((column, index) => {
    byColumn[column] = record[index] ?? '';
  });
  return byColumn;
});

const accounts = rows.map((row) => ({
  xmlid: row['id'] ?? '',
  parentXmlid: row['parent_id'] || null,
  active: boolOf(row['active'] ?? '', 'active'),
  name: translated(row['name'] ?? '', row['name@ar'] ?? ''),
  code: row['code'] ?? '',
  accountType: row['account_type'] ?? '',
  reconcile: row['reconcile'] === '' ? null : boolOf(row['reconcile'] ?? '', 'reconcile'),
}));

for (const account of accounts) {
  if (account.xmlid === '') throw new Error('account row without id');
  if (account.code === '') throw new Error('account ' + account.xmlid + ' without code');
  if (account.accountType === '') throw new Error('account ' + account.xmlid + ' without type');
}

const counts = {
  accountRows: accounts.length,
  groupRows: accounts.filter((row) => !row.active).length,
  accounts: accounts.filter((row) => row.active).length,
  reconciledAccounts: accounts.filter((row) => row.reconcile === true).length,
};
for (const name of Object.keys(EXPECTED) as (keyof typeof EXPECTED)[]) {
  assertCount(name, counts[name]);
}

const bundle = {
  provenance: {
    module: 'l10n_kw',
    template: 'kw',
    odooCommit: '67611077d3ee',
    sources: ['data/template/account.account-kw.csv'],
  },
  counts,
  accounts,
};

await Bun.write(outFile, JSON.stringify(bundle, null, 2) + '\n');
process.stdout.write('wrote ' + outFile + ' (' + counts.accountRows + ' rows)\n');
