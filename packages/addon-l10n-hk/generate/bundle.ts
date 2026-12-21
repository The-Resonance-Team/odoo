/**
 * One-off generator for the Hong Kong (l10n_hk) chart bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_hk data sources and
 * emits lib/bundle.json. Run from the repository root:
 *
 *   L10N_HK_DIR=/path/to/odoo-old/addons/l10n_hk bun run packages/addon-l10n-hk/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_hk/data/template/account.account-hk.csv
 *   addons/l10n_hk/data/account.account.tag.csv
 *   addons/l10n_hk/data/template/account.depreciation.model-hk.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): the header names the
 * columns, a @lang suffix is a translated value, a slash in a column groups
 * one2many rows (none of the HK files use it), empty values are skipped.
 * The generator asserts every expected count and every parent/tag/model
 * reference, so drift fails loudly. It writes plain two-space JSON; run
 * `bun fmt` afterwards because the committed bundle is formatter output.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, intOf, splitList, translated } from './values';

const repoRoot = resolve(import.meta.dir, '../../..');
const l10nDir = process.env.L10N_HK_DIR ?? resolve(repoRoot, '../odoo-old/addons/l10n_hk');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');
const LANGS = ['zh_HK'] as const;

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await Bun.file(resolve(l10nDir, relPath)).text()));
}

const accountRows = await readCsv('data/template/account.account-hk.csv');
const tagRows = await readCsv('data/account.account.tag.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-hk.csv');

const accounts = accountRows.map((row) => ({
  xmlid: row['id'] ?? '',
  code: row['code'] ?? '',
  name: translated(row, 'name', LANGS),
  description: Object.keys(translated(row, 'description', LANGS)).length
    ? translated(row, 'description', LANGS)
    : null,
  tagXmlids: splitList(row['tag_ids'] ?? '', ','),
  accountType: row['account_type'] ?? '',
  reconcile: boolOf(row['reconcile'] ?? ''),
  nonTrade: boolOf(row['non_trade'] ?? ''),
  active: boolOf(row['active'] ?? ''),
  parentXmlid: row['parent_id'] || null,
  depreciationModelXmlid: row['depreciation_model_id'] || null,
}));

const tags = tagRows.map((row) => ({
  xmlid: `l10n_hk.${row['id'] ?? ''}`,
  name: translated(row, 'name', LANGS),
  applicability: row['applicability'] ?? '',
  countryCode: (row['country_id/id'] ?? '').split('.').pop()?.toUpperCase() ?? '',
}));

const depreciationModels = depreciationRows.map((row) => ({
  xmlid: row['id'] ?? '',
  method: row['method'] ?? '',
  methodNumber: intOf(row['method_number'] ?? ''),
  methodPeriod: intOf(row['method_period'] ?? ''),
  methodProgressFactor: row['method_progress_factor'] || null,
}));

// --- assertions -----------------------------------------------------------
const fail = (message: string): never => {
  throw new Error(`l10n_hk bundle drift: ${message}`);
};
if (accounts.length !== 217) fail(`expected 217 accounts, got ${accounts.length}`);
if (tags.length !== 3) fail(`expected 3 tags, got ${tags.length}`);
if (depreciationModels.length !== 7) {
  fail(`expected 7 depreciation models, got ${depreciationModels.length}`);
}
const accountXmlids = new Set(accounts.map((row) => row.xmlid));
const tagXmlids = new Set(tags.map((row) => row.xmlid));
const depreciationXmlids = new Set(depreciationModels.map((row) => row.xmlid));
if (accountXmlids.size !== accounts.length) fail('duplicate account xmlid');
for (const row of accounts) {
  if (row.parentXmlid && !accountXmlids.has(row.parentXmlid)) {
    fail(`account ${row.xmlid} has unknown parent ${row.parentXmlid}`);
  }
  if (row.depreciationModelXmlid && !depreciationXmlids.has(row.depreciationModelXmlid)) {
    fail(`account ${row.xmlid} has unknown depreciation model ${row.depreciationModelXmlid}`);
  }
  for (const tag of row.tagXmlids) {
    if (tag.startsWith('l10n_hk.') && !tagXmlids.has(tag)) {
      fail(`account ${row.xmlid} has unknown HK tag ${tag}`);
    }
  }
}
if (tags.some((row) => row.countryCode !== 'HK')) fail('every tag is on base.hk');
if (depreciationModels.some((row) => row.methodNumber === null)) {
  fail('every depreciation model has a method number');
}

const bundle = {
  provenance: {
    source: 'odoo-old/addons/l10n_hk',
    commit: '67611077d3ee',
    files: [
      'data/template/account.account-hk.csv',
      'data/account.account.tag.csv',
      'data/template/account.depreciation.model-hk.csv',
    ],
  },
  counts: {
    accounts: accounts.length,
    parentAccounts: accounts.filter((row) => row.parentXmlid === null).length,
    activeAccounts: accounts.filter((row) => row.active === true).length,
    accountsWithDepreciationModel: accounts.filter((row) => row.depreciationModelXmlid !== null)
      .length,
    tags: tags.length,
    depreciationModels: depreciationModels.length,
  },
  accounts,
  tags,
  depreciationModels,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(
  `wrote ${outFile}: ${accounts.length} accounts, ${tags.length} tags, ${depreciationModels.length} depreciation models\n`,
);
