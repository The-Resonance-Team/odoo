/**
 * One-off generator for the South Africa (l10n_za) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_za sources and
 * emits lib/bundle.json and lib/report-bundle.json. Run from the repository
 * root with the pinned checkout available:
 *
 *   ZA_ODOO_DIR=/path/to/odoo-old/addons/l10n_za bun run packages/addon-l10n-za/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_za/data/template/account.account-za.csv
 *   addons/l10n_za/data/template/account.tax.group-za.csv
 *   addons/l10n_za/data/template/account.tax-za.csv
 *   addons/l10n_za/data/account.account.tag.csv
 *   addons/l10n_za/data/account_tax_report_data.xml
 *
 * CSV parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped and continuation rows (empty id) extend the previous record's
 * one2many lines. The ZA tax CSV has no amount_type column (Odoo default
 * 'percent'), no children_tax_ids, no include_base_amount, no sequence and
 * no active column.
 *
 * The generator asserts every expected count and fails loudly on drift.
 * Run `bun fmt packages/addon-l10n-za` afterwards: the JSON is emitted plain
 * and the repository formatter compacts short arrays.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { buildZaReport } from './report';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const l10nDir = process.env['ZA_ODOO_DIR'] ?? resolve(repoRoot, '../odoo-old/addons/l10n_za');
const bundleFile = resolve(generatorDir, '../lib/bundle.json');
const reportFile = resolve(generatorDir, '../lib/report-bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

function required(value: string | undefined, what: string): string {
  if (!value) throw new Error(`missing ${what}`);
  return value;
}

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function splitList(value: string, separator: string): string[] {
  if (!value) return [];
  return value.split(separator).filter((part) => part !== '');
}

function translated(text: string): { en_US?: string } {
  return text ? { en_US: text } : {};
}

function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const result = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!result.has(lastId)) result.set(lastId, { top: {}, repartition: [] });
      const record = result.get(lastId);
      if (record) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          record.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const record = result.get(lastId);
    if (!record) continue;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const path = key.slice(0, slash);
      const field = key.slice(slash + 1);
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        record.repartition.push({});
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[field] = value;
    }
  }
  return result;
}

const accountRows = await readCsv('data/template/account.account-za.csv');
const groupRows = await readCsv('data/template/account.tax.group-za.csv');
const taxRows = await readCsv('data/template/account.tax-za.csv');
const tagRows = await readCsv('data/account.account.tag.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((row) => row['id']).map((row) => required(row['id'], 'tax id'));

const accounts = accountRows.map((row) => ({
  xmlid: required(row['id'], 'account id'),
  name: translated(row['name'] ?? ''),
  code: row['code'] ?? '',
  accountType: row['account_type'] ?? '',
  reconcile: boolOf(row['reconcile'] ?? ''),
}));

const taxGroups = groupRows.map((row) => ({
  xmlid: required(row['id'], 'tax group id'),
  name: translated(row['name'] ?? ''),
  countryCode: countryCodeOf(row['country_id'] ?? '') ?? 'ZA',
}));

const taxes = taxXmlids.map((xmlid) => {
  const record = parsedTaxes.get(xmlid);
  if (!record) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = record.top;
  return {
    xmlid,
    name: translated(top['name'] ?? ''),
    description: top['description'] ? translated(top['description']) : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label']) : null,
    amount: top['amount'] ?? null,
    // No amount_type column: Odoo's default applies.
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    includeBaseAmount: false,
    repartitionLines: record.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const tagNames = tagRows.map((row) => required(row['name'], 'tag name'));

const report = buildZaReport(await readText('data/account_tax_report_data.xml'));
const reportExpressions = report.lines.flatMap((line) => line.expressions);

const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  groupTaxes: taxes.filter((tax) => tax.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  taxTagRefs: taxes.reduce(
    (sum, tax) => sum + tax.repartitionLines.reduce((n, line) => n + line.tagNames.length, 0),
    0,
  ),
  distinctTaxTagNames: new Set(
    taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames)),
  ).size,
  accountTagNames: tagNames.length,
  reportColumns: report.columns.length,
  reportLines: report.lines.length,
  reportExpressions: reportExpressions.length,
  reportAggregationFormulas: report.lines.filter((line) => line.aggregationFormula !== null).length,
  reportTaxTagExpressions: reportExpressions.filter(
    (expression) => expression.engine === 'tax_tags',
  ).length,
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 119,
  taxGroups: 2,
  taxes: 16,
  percentTaxes: 16,
  groupTaxes: 0,
  repartitionLines: 64,
  taxTagRefs: 46,
  distinctTaxTagNames: 21,
  accountTagNames: 16,
  reportColumns: 1,
  reportLines: 28,
  reportExpressions: 21,
  reportAggregationFormulas: 7,
  reportTaxTagExpressions: 21,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const groupXmlids = new Set(taxGroups.map((group) => group.xmlid));
const accountXmlids = new Set(accounts.map((account) => account.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
if (new Set(taxXmlids).size !== taxes.length) throw new Error('duplicate tax xmlid');

// Every tag a tax repartition line references is created by a tax_tags
// expression of the same report (the report loads before the chart template).
const reportTagNames = new Set(
  reportExpressions
    .filter((expression) => expression.engine === 'tax_tags')
    .flatMap((expression) => expression.references.tags),
);
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const tag of line.tagNames) {
      if (!reportTagNames.has(tag)) {
        throw new Error(`tax tag not created by the report: ${tax.xmlid} -> ${tag}`);
      }
    }
  }
}

await Bun.write(
  bundleFile,
  `${JSON.stringify({ accounts, taxGroups, taxes, tagNames }, null, 2)}\n`,
);
await Bun.write(reportFile, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`wrote ${bundleFile} and ${reportFile}\n${JSON.stringify(counts, null, 2)}\n`);
