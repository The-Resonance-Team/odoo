/**
 * One-off generator for the United States (l10n_us_account) pure bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_us_account template
 * sources and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-us-account/generate/bundle.ts
 *
 * ODOO_OLD defaults to a sibling checkout ../odoo-old of the repository.
 *
 * Provenance:
 *   addons/l10n_us_account/data/template/account.account-us.csv
 *   addons/l10n_us_account/data/template/account.tax.group-us.csv
 *   addons/l10n_us_account/data/template/account.tax-us.csv
 *   addons/l10n_us_account/data/template/account.fiscal.position-us.csv
 *   addons/l10n_us_account/data/template/account.depreciation.model-us.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; every slash path on a row appends one nested record
 * (create_added is per row), so each tax CSV row contributes exactly one
 * repartition line. Empty values are skipped and booleans are
 * literal-evaluated.
 *
 * The six l10n_us_account columns on account.tax (jurisdiction type, state,
 * county, city, exempt/nontaxable parent) are never populated by the chart
 * template data: the tax CSV has no such column and template_us.py sets none
 * of them. The generator asserts both facts.
 *
 * The generator asserts every expected count and every xmlid reference and
 * fails loudly on drift. Data lives in lib/bundle.json (generated deployment
 * data, not linted source); lib/bundle.ts is its typed surface.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { intOf, parseTaxCsv } from './parse';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_us_account');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

interface TranslatedText {
  en_US?: string;
}

function translated(base: string): TranslatedText {
  return base ? { en_US: base } : {};
}

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

const taxRows = await readCsv('data/template/account.tax-us.csv');
const groupRows = await readCsv('data/template/account.tax.group-us.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-us.csv');
const accountRows = await readCsv('data/template/account.account-us.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-us.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

// The six l10n_us_account columns on account.tax are never populated by the
// chart template data.
for (const row of taxRows) {
  for (const key of Object.keys(row)) {
    if (key.startsWith('l10n_us_')) {
      throw new Error(`unexpected l10n_us_* column in the tax CSV: ${key}`);
    }
  }
}
const templateUs = await readText('models/template_us.py');
for (const fieldName of [
  'l10n_us_jurisdiction_type',
  'l10n_us_state_id',
  'l10n_us_county_id',
  'l10n_us_city_id',
  'l10n_us_exempt_parent_tax_id',
  'l10n_us_nontaxable_parent_tax_id',
]) {
  if (new RegExp(`['"]${fieldName}['"]\\s*:`).test(templateUs)) {
    throw new Error(`template_us.py sets ${fieldName}; the bundle must carry it`);
  }
}

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    // No sequence column: null means Odoo's Integer default 1.
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    name: translated(top['name'] ?? ''),
    description: top['description'] ? translated(top['description']) : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label']) : null,
    amount: top['amount'] ?? null,
    // No amount_type column: Odoo's default applies.
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    // No include_base_amount column: Odoo's default false.
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'US',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'] as string,
  // The CSV has no sequence column; Odoo's Integer default is 0.
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  active: boolOf(r['active'] ?? '') ?? true,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  countryGroupXmlid: r['country_group_id'] || null,
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  parentXmlid: r['parent_id'] || null,
  active: boolOf(r['active'] ?? ''),
  name: translated(r['name'] ?? ''),
  accountType: r['account_type'] ?? '',
  description: r['description'] ? translated(r['description']) : null,
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  depreciationModelXmlid: r['depreciation_model_id'] || null,
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
  // code_digits is '0' for the US template: the CSV has no code column.
  code: r['code'] || null,
}));

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'] as string,
  method: r['method'] ?? '',
  methodNumber: intOf(r['method_number'] ?? ''),
  methodPeriod: intOf(r['method_period'] ?? ''),
  // Exact CSV decimal text; empty means Odoo's Float default 0.0.
  methodProgressFactor: r['method_progress_factor'] || null,
}));

const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  depreciationModels: depreciationModels.length,
  tagNames: taxes.reduce(
    (sum, t) => sum + t.repartitionLines.reduce((n, l) => n + l.tagNames.length, 0),
    0,
  ),
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 129,
  taxGroups: 23,
  fiscalPositions: 2,
  taxes: 46,
  repartitionLines: 184,
  fiscalPositionLinks: 46,
  depreciationModels: 6,
  tagNames: 0,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownAccountXmlids = new Set(accounts.map((a) => a.xmlid));
const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const knownDepreciationXmlids = new Set(depreciationModels.map((d) => d.xmlid));
if (knownAccountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
if (knownTaxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');
for (const account of accounts) {
  if (account.parentXmlid && !knownAccountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
  if (
    account.depreciationModelXmlid &&
    !knownDepreciationXmlids.has(account.depreciationModelXmlid)
  ) {
    throw new Error(
      `dangling depreciation_model_id: ${account.xmlid} -> ${account.depreciationModelXmlid}`,
    );
  }
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_us_account',
    template: 'us',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-us.csv',
      'data/template/account.tax.group-us.csv',
      'data/template/account.tax-us.csv',
      'data/template/account.fiscal.position-us.csv',
      'data/template/account.depreciation.model-us.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  depreciationModels,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
