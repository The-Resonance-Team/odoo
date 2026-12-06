/**
 * One-off generator for the United States (l10n_us_account) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_us_account
 * template sources and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-us/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_us_account/data/template/account.tax-us.csv
 *   addons/l10n_us_account/data/template/account.tax.group-us.csv
 *   addons/l10n_us_account/data/template/account.fiscal.position-us.csv
 *   addons/l10n_us_account/data/template/account.account-us.csv
 *   addons/l10n_us_account/data/tax_report.xml (counts only)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400). Empty values are
 * skipped. The US tax CSV has no amount_type column (Odoo default
 * 'percent'), no tag_ids, no children_tax_ids, no original_tax_ids, no
 * sequence and no active column.
 *
 * The six l10n_us_account columns on account.tax (jurisdiction type,
 * state, county, city, exempt/nontaxable parent) are not referenced by
 * any chart template data: the CSV has no such columns and
 * template_us.py sets none of them. The generator asserts that.
 *
 * l10n_us base data (counties, cities) is not read: the tax template
 * references neither.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const l10nDir = resolve(repoRoot, '../odoo-old/addons/l10n_us_account');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const res = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!res.has(lastId)) res.set(lastId, { top: {}, repartition: [] });
      const rec = res.get(lastId);
      if (rec) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          rec.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const rec = res.get(lastId);
    if (!rec) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const pathStr = key.slice(0, slash);
      const fname = key.slice(slash + 1);
      if (!createdPaths.has(pathStr)) {
        createdPaths.add(pathStr);
        rec.repartition.push({});
      }
      const line = rec.repartition[rec.repartition.length - 1];
      if (line) line[fname] = value;
    }
  }
  return res;
}

const taxRows = await readCsv('data/template/account.tax-us.csv');
const groupRows = await readCsv('data/template/account.tax.group-us.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-us.csv');
const accountRows = await readCsv('data/template/account.account-us.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

// The six l10n_us_account columns on account.tax are never populated by
// the chart template data.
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
    name: translated(top['name'] ?? '', ''),
    description: top['description'] ? translated(top['description'], '') : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label'], '') : null,
    amount: top['amount'] ?? null,
    // No amount_type column: Odoo's default applies.
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    includeBaseAmount: false,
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
  xmlid: r['id'],
  name: translated(r['name'] ?? '', ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'US',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  // The CSV has no sequence column; Odoo's Integer default is 0.
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  active: boolOf(r['active'] ?? '') ?? true,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  countryGroupXmlid: r['country_group_id'] || null,
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', ''),
  // code_digits is '0' for the US template: the CSV has no code column.
  code: r['code'] || null,
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  active: boolOf(r['active'] ?? ''),
  parentXmlid: r['parent_id'] || null,
  depreciationModelXmlid: r['depreciation_model_id'] || null,
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
}));

const reportXml = await readText('data/tax_report.xml');
const reportCounts = {
  reports: (reportXml.match(/model="account\.report"/g) ?? []).length,
  columns: (reportXml.match(/model="account\.report\.column"/g) ?? []).length,
  lines: (reportXml.match(/model="account\.report\.line"/g) ?? []).length,
  expressions: (reportXml.match(/model="account\.report\.expression"/g) ?? []).length,
};

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: taxes.reduce(
    (sum, t) => sum + t.repartitionLines.reduce((n, l) => n + l.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  reportColumns: reportCounts.columns,
  reportLines: reportCounts.lines,
  reportExpressions: reportCounts.expressions,
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 129,
  taxGroups: 23,
  fiscalPositions: 2,
  taxes: 46,
  percentTaxes: 46,
  groupTaxes: 0,
  repartitionLines: 184,
  tagNames: 0,
  fiscalPositionLinks: 46,
  reportColumns: 2,
  reportLines: 0,
  reportExpressions: 0,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
}
if (knownTaxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');

const bundle = {
  provenance: {
    module: 'l10n_us_account',
    template: 'us',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.tax-us.csv',
      'data/template/account.tax.group-us.csv',
      'data/template/account.fiscal.position-us.csv',
      'data/template/account.account-us.csv',
    ],
    reportXml: 'data/tax_report.xml (counted only; account.report rows not loaded)',
  },
  counts,
  reportCounts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
