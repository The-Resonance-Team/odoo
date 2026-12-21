/**
 * One-off generator for the Qatar (l10n_qa) chart deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_qa template source
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-qa/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_qa/data/template/account.account-qa.csv (165 rows)
 *   addons/l10n_qa/models/template_qa.py (the only template data file set)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1400): empty values are
 * skipped (the ORM default applies), 'field@lang' columns are translations
 * and are never coerced, boolean columns go through literal_eval, char
 * columns are stripped.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, translatedText } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_qa');
const outFile = resolve(generatorDir, '../lib/bundle.json');

const templateDir = resolve(l10nDir, 'data/template');
const templateFiles = (await readdir(templateDir)).sort();
if (templateFiles.join(',') !== 'account.account-qa.csv') {
  throw new Error(`unexpected template data files: ${templateFiles.join(', ')}`);
}
const csvText = await Bun.file(resolve(templateDir, 'account.account-qa.csv')).text();
const rows = toObjects(parseCsv(csvText));

const accounts = rows.map((r) => ({
  xmlid: r['id'] ?? '',
  parentXmlid: r['parent_id'] || null,
  // null = absent from the CSV, so Odoo's model default applies (active: true).
  active: boolOf(r['active'] ?? ''),
  name: translatedText(r['name'] ?? '', r['name@ar_001'] ?? ''),
  code: (r['code'] ?? '').trim(),
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
}));

const counts = {
  accountRows: accounts.length,
  groupRows: accounts.filter((a) => a.active === false).length,
  leafRows: accounts.filter((a) => a.active === true).length,
  rootRows: accounts.filter((a) => a.parentXmlid === null).length,
  arabicNames: accounts.filter((a) => a.name.ar_001 !== undefined).length,
  reconcileTrue: accounts.filter((a) => a.reconcile === true).length,
  reconcileFalse: accounts.filter((a) => a.reconcile === false).length,
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 165,
  groupRows: 29,
  leafRows: 136,
  rootRows: 31,
  arabicNames: 158,
  reconcileTrue: 5,
  reconcileFalse: 131,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const byXmlid = new Map(accounts.map((a) => [a.xmlid, a]));
if (byXmlid.size !== accounts.length) throw new Error('duplicate account xmlid');
const codes = new Set(accounts.map((a) => a.code));
if (codes.size !== accounts.length) throw new Error('duplicate account code');
for (const account of accounts) {
  if (!account.xmlid) throw new Error('account row without xmlid');
  if (!account.name.en_US) throw new Error(`account ${account.xmlid} has no name`);
  if (!account.accountType) throw new Error(`account ${account.xmlid} has no account_type`);
  if (account.parentXmlid !== null && !byXmlid.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
}
// The template's group rows are the inactive parents; leaf rows hang off them.
for (const account of accounts) {
  if (account.parentXmlid === null) continue;
  const parent = byXmlid.get(account.parentXmlid);
  if (parent?.active !== false) {
    throw new Error(`parent ${account.parentXmlid} of ${account.xmlid} is not a group row`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_qa',
    template: 'qa',
    odooCommit: '67611077d3ee',
    sources: ['data/template/account.account-qa.csv'],
  },
  counts,
  accounts,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
