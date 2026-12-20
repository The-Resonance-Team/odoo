/**
 * One-off generator for the Georgian (l10n_ge) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ge template CSVs and
 * emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-ge/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ge/data/template/account.account-ge.csv (306 rows)
 *   addons/l10n_ge/data/template/account.tax.group-ge.csv (5 rows)
 *   addons/l10n_ge/data/template/account.fiscal.position-ge.csv (4 rows)
 *   addons/l10n_ge/data/template/account.tax-ge.csv (36 taxes, 150 lines)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, a row without an id continues the previous record, and each
 * repartition path opens one command per row. Odoo Boolean defaults are
 * applied in the bundle (reconcile/non_trade false, active true) so a consumer
 * never re-implements them; null still means "the CSV did not set it" where
 * Odoo has no simple default (use_in_tax_closing).
 *
 * The generator asserts every expected count and fails loudly on drift. Run
 * `bun fmt` afterwards: the repository formatter collapses short JSON arrays.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { readL10nGe } from './paths';
import { parseTaxCsv, taxXmlids, toTaxBundleRows } from './tax-csv';
import { boolOf, countryCodeOf, translated } from './values';

const outFile = resolve(import.meta.dir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readL10nGe(relPath)));
}

const accountRows = await readCsv('data/template/account.account-ge.csv');
const groupRows = await readCsv('data/template/account.tax.group-ge.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-ge.csv');
const taxRows = await readCsv('data/template/account.tax-ge.csv');

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@ka'] ?? ''),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  // Boolean defaults: reconcile/non_trade False, active True.
  reconcile: boolOf(r['reconcile'] ?? '') ?? false,
  nonTrade: boolOf(r['non_trade'] ?? '') ?? false,
  active: boolOf(r['active'] ?? '') ?? true,
  parentXmlid: r['parent_id'] || null,
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@ka'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'GE',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  // Odoo Integer default 0 when the column is absent.
  sequence: Number(r['sequence'] ?? '0'),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
}));

const parsedTaxes = parseTaxCsv(taxRows);
const taxIds = taxXmlids(taxRows);
const taxes = toTaxBundleRows(parsedTaxes, taxIds, translated, boolOf);
const tagNames = [
  ...new Set(taxes.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames))),
].sort();

const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 306,
  taxGroups: 5,
  fiscalPositions: 4,
  taxes: 36,
  repartitionLines: 150,
  tagNames: 53,
  fiscalPositionLinks: 25,
  originalTaxLinks: 10,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const accountXmlids = new Set(accounts.map((a) => a.xmlid));
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
for (const account of accounts) {
  if (account.parentXmlid !== null && !accountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
}
const groupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const fpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const taxIdSet = new Set(taxIds);
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!fpXmlids.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!taxIdSet.has(original))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_ge',
    template: 'ge',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-ge.csv',
      'data/template/account.tax.group-ge.csv',
      'data/template/account.fiscal.position-ge.csv',
      'data/template/account.tax-ge.csv',
    ],
    reportXml: 'data/account_tax_report_data.xml',
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
