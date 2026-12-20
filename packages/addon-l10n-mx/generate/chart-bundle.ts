/**
 * One-off generator for the Mexico (l10n_mx) chart deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_mx template sources
 * and emits lib/chart-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-mx/generate/chart-bundle.ts
 *
 * `ODOO_OLD` defaults to `<repo>/../odoo-old`.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_mx/data/template/account.account-mx.csv
 *   addons/l10n_mx/data/template/account.tax.group-mx.csv
 *   addons/l10n_mx/data/template/account.fiscal.position-mx.csv
 *   addons/l10n_mx/data/template/account.tax-mx.csv
 *   addons/l10n_mx/data/template/account.asset-mx.csv
 *   addons/l10n_mx/data/template/account.depreciation.model-mx.csv
 *   addons/l10n_mx/data/account.account.tag.csv
 *   addons/l10n_mx/data/l10n_mx_uom.xml
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, '@' columns are translations, nested '/' paths become sub-records
 * (one per CSV row) and many2many strings are split on ',' (chart_template.py:
 * 654-657). Tax tags use TAX_TAG_DELIMITER '||' (chart_template.py:33,1344).
 * Amounts stay strings so Odoo's exact decimals survive.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { expectColumns, parseCsv, toObjects } from './csv';
import { parseTaxes } from './tax-bundle';
import { boolOf, countryCodeOf, numberOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_mx');
const outFile = resolve(generatorDir, '../lib/chart-bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

const accountRows = await readCsv('data/template/account.account-mx.csv');
expectColumns('account.account-mx.csv', accountRows, [
  'id',
  'parent_id',
  'active',
  'name',
  'code',
  'account_type',
  'reconcile',
  'tag_ids',
  'non_trade',
  'name@es',
  'description',
  'description@es',
  'depreciation_model_id',
]);
const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  parentXmlid: r['parent_id'] || null,
  active: boolOf(r['active'] ?? ''),
  name: translated(r['name'] ?? '', r['name@es'] ?? ''),
  code: r['code'] || null,
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  description: translated(r['description'] ?? '', r['description@es'] ?? ''),
  depreciationModelXmlid: r['depreciation_model_id'] || null,
  // Odoo stores the resolved xmlid (l10n_mx.tag_...); the bundle keeps local
  // xmlids uniformly, so the module prefix is dropped.
  tagXmlids: splitList(r['tag_ids'] ?? '', ',').map((tag) => tag.replace(/^l10n_mx\./, '')),
}));

const accountTagRows = await readCsv('data/account.account.tag.csv');
expectColumns('account.account.tag.csv', accountTagRows, [
  'id',
  'name',
  'applicability',
  'country_id/id',
  'color',
  'name@es_419',
]);
const accountTags = accountTagRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@es_419'] ?? '', 'en_US', 'es_419'),
  applicability: r['applicability'] ?? '',
  countryCode: countryCodeOf(r['country_id/id'] ?? ''),
  color: numberOf(r['color'] ?? ''),
}));

const taxGroupRows = await readCsv('data/template/account.tax.group-mx.csv');
expectColumns('account.tax.group-mx.csv', taxGroupRows, ['id', 'name', 'country_id', 'name@es']);
const taxGroups = taxGroupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@es'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const fiscalPositionRows = await readCsv('data/template/account.fiscal.position-mx.csv');
expectColumns('account.fiscal.position-mx.csv', fiscalPositionRows, [
  'id',
  'sequence',
  'name',
  'name@es',
  'country_id',
]);
const fiscalPositions = fiscalPositionRows.map((r) => ({
  xmlid: r['id'] as string,
  sequence: numberOf(r['sequence'] ?? '') ?? 0,
  name: translated(r['name'] ?? '', r['name@es'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const taxes = parseTaxes(await readCsv('data/template/account.tax-mx.csv'));

const assetRows = await readCsv('data/template/account.asset-mx.csv');
expectColumns('account.asset-mx.csv', assetRows, [
  'id',
  'name',
  'name@es',
  'account_depreciation_id',
  'account_depreciation_expense_id',
  'method_period',
  'method_number',
]);
const assets = assetRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@es'] ?? ''),
  accountDepreciationXmlid: r['account_depreciation_id'] || null,
  accountDepreciationExpenseXmlid: r['account_depreciation_expense_id'] || null,
  methodPeriod: numberOf(r['method_period'] ?? ''),
  methodNumber: numberOf(r['method_number'] ?? ''),
}));

const depreciationRows = await readCsv('data/template/account.depreciation.model-mx.csv');
expectColumns('account.depreciation.model-mx.csv', depreciationRows, [
  'id',
  'method',
  'method_number',
  'method_period',
]);
const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'] as string,
  method: r['method'] ?? '',
  methodNumber: numberOf(r['method_number'] ?? ''),
  methodPeriod: numberOf(r['method_period'] ?? ''),
}));

const uomXml = await readText('data/l10n_mx_uom.xml');
const uoms = [
  ...uomXml.matchAll(/<record id="([^"]+)" model="uom\.uom">([\s\S]*?)<\/record>/g),
].map((m) => {
  const body = m[2] as string;
  const name = /<field name="name">([^<]*)<\/field>/.exec(body)?.[1] ?? '';
  const factor = /<field name="relative_factor" eval="([^"]*)"/.exec(body)?.[1] ?? '';
  return { xmlid: m[1] as string, name, relativeFactor: numberOf(factor) };
});

const counts = {
  accountRows: accounts.length,
  accountTags: accountTags.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  tagNames: taxes.reduce(
    (n, t) => n + t.repartitionLines.reduce((m, l) => m + l.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
  taxAlternatives: taxes.reduce((n, t) => n + t.originalTaxIds.length, 0),
  assets: assets.length,
  depreciationModels: depreciationModels.length,
  uoms: uoms.length,
};
const expected: Record<keyof typeof counts, number> = {
  accountRows: 324,
  accountTags: 2,
  taxGroups: 14,
  fiscalPositions: 5,
  taxes: 33,
  repartitionLines: 138,
  tagNames: 45,
  fiscalPositionLinks: 15,
  taxAlternatives: 7,
  assets: 9,
  depreciationModels: 5,
  uoms: 3,
};
for (const key of Object.keys(counts) as (keyof typeof counts)[]) {
  if (expected[key] !== 0 && counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const accountXmlids = new Set(accounts.map((a) => a.xmlid));
const taxXmlids = new Set(taxes.map((t) => t.xmlid));
const groupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const fpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const modelXmlids = new Set(depreciationModels.map((d) => d.xmlid));
const tagXmlids = new Set(accountTags.map((t) => t.xmlid));
for (const account of accounts) {
  if (account.parentXmlid && !accountXmlids.has(account.parentXmlid))
    throw new Error(`dangling parent: ${account.xmlid} -> ${account.parentXmlid}`);
  if (account.depreciationModelXmlid && !modelXmlids.has(account.depreciationModelXmlid))
    throw new Error(`dangling depreciation model: ${account.xmlid}`);
  for (const tag of account.tagXmlids) {
    if (!tagXmlids.has(tag)) throw new Error(`dangling account tag: ${account.xmlid} -> ${tag}`);
  }
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid))
    throw new Error(`dangling tax group: ${tax.xmlid}`);
  for (const fp of tax.fiscalPositionXmlids)
    if (!fpXmlids.has(fp)) throw new Error(`dangling fiscal position: ${tax.xmlid} -> ${fp}`);
  for (const alt of tax.originalTaxIds)
    if (!taxXmlids.has(alt)) throw new Error(`dangling original tax: ${tax.xmlid} -> ${alt}`);
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid))
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
  }
}
for (const asset of assets) {
  for (const ref of [asset.accountDepreciationXmlid, asset.accountDepreciationExpenseXmlid]) {
    if (ref && !accountXmlids.has(ref))
      throw new Error(`dangling asset account: ${asset.xmlid} -> ${ref}`);
  }
}
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
if (taxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');

const bundle = {
  provenance: {
    module: 'l10n_mx',
    template: 'mx',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-mx.csv',
      'data/template/account.tax.group-mx.csv',
      'data/template/account.fiscal.position-mx.csv',
      'data/template/account.tax-mx.csv',
      'data/template/account.asset-mx.csv',
      'data/template/account.depreciation.model-mx.csv',
      'data/account.account.tag.csv',
      'data/l10n_mx_uom.xml',
    ],
  },
  counts,
  accountTags,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  assets,
  depreciationModels,
  uoms,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
