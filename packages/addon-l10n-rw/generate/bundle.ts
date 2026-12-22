/**
 * One-off generator for the Rwanda (l10n_rw) chart deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_rw template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-rw/generate/bundle.ts
 *
 * ODOO_OLD defaults to a sibling '../odoo-old' of this repository.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_rw/data/template/account.account-rw.csv
 *   addons/l10n_rw/data/template/account.tax.group-rw.csv
 *   addons/l10n_rw/data/template/account.fiscal.position-rw.csv
 *   addons/l10n_rw/data/template/account.tax-rw.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, so an absent column keeps the Odoo field default. The tax CSV's
 * repartition columns are one line per row; tag ids are '||'-separated
 * (TAX_TAG_DELIMITER, chart_template.py:33). The generator asserts every
 * expected count and reference and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const workspaceRoot = resolve(import.meta.dir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(workspaceRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_rw');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/** Group the flat tax CSV: a row with an id starts a tax; every row adds one repartition line. */
function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const parsed = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      parsed.set(lastId, { top: {}, repartition: [] });
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value || key.includes('/')) continue;
        (parsed.get(lastId) as ParsedTax).top[key] = value;
      }
    }
    const record = parsed.get(lastId);
    if (!record) continue;
    const line: Record<string, string> = {};
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      line[key.slice(key.indexOf('/') + 1)] = value;
    }
    if (Object.keys(line).length > 0) record.repartition.push(line);
  }
  return parsed;
}

const accountRows = await readCsv('data/template/account.account-rw.csv');
const groupRows = await readCsv('data/template/account.tax.group-rw.csv');
const positionRows = await readCsv('data/template/account.fiscal.position-rw.csv');
const taxRows = await readCsv('data/template/account.tax-rw.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id'] as string);

const accounts = accountRows.map((row) => ({
  xmlid: row['id'],
  name: translated(row['name'] ?? ''),
  code: row['code'] ?? '',
  accountType: row['account_type'] ?? '',
  reconcile: boolOf(row['reconcile'] ?? ''),
  nonTrade: boolOf(row['non_trade'] ?? ''),
}));

const taxGroups = groupRows.map((row) => ({
  xmlid: row['id'],
  name: translated(row['name'] ?? ''),
  countryCode: countryCodeOf(row['country_id'] ?? ''),
}));

const fiscalPositions = positionRows.map((row) => ({
  xmlid: row['id'],
  name: translated(row['name'] ?? ''),
  // The CSV always sets sequence; Odoo's Integer default is 0 when absent.
  sequence: Number(row['sequence'] || '0'),
  autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(row['country_id'] ?? ''),
  countryGroupXmlid: row['country_group_id'] || null,
}));

const taxes = taxXmlids.map((xmlid) => {
  const record = parsedTaxes.get(xmlid) as ParsedTax;
  const top = record.top;
  return {
    xmlid,
    // The CSV sets sequence 1..9; Odoo's Integer default is 0 when absent.
    sequence: Number(top['sequence'] || '0'),
    name: translated(top['name'] ?? ''),
    description: top['description'] ? translated(top['description']) : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label']) : null,
    // Exact CSV decimal text; every RW tax sets it.
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    // Not a CSV column in l10n_rw; account.tax default is False.
    includeBaseAmount: false,
    repartitionLines: record.repartition.map((line) => ({
      factorPercent: line['factor_percent'] ?? '100',
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const tagNames = [
  ...new Set(taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
].sort();

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  groupTaxes: taxes.filter((tax) => tax.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  tagOccurrences: taxes.reduce(
    (sum, tax) => sum + tax.repartitionLines.reduce((n, line) => n + line.tagNames.length, 0),
    0,
  ),
  distinctTagNames: tagNames.length,
  fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 164,
  taxGroups: 2,
  fiscalPositions: 2,
  taxes: 9,
  percentTaxes: 9,
  groupTaxes: 0,
  repartitionLines: 36,
  tagOccurrences: 18,
  distinctTagNames: 9,
  fiscalPositionLinks: 9,
  originalTaxLinks: 2,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const accountXmlids = new Set(accounts.map((row) => row.xmlid));
const groupXmlids = new Set(taxGroups.map((row) => row.xmlid));
const positionXmlids = new Set(fiscalPositions.map((row) => row.xmlid));
const taxXmlidSet = new Set(taxXmlids);
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const position of tax.fiscalPositionXmlids) {
    if (!positionXmlids.has(position)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${position}`);
    }
  }
  for (const original of tax.originalTaxXmlids) {
    if (!taxXmlidSet.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');

const bundle = {
  provenance: {
    module: 'l10n_rw',
    template: 'rw',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-rw.csv',
      'data/template/account.tax.group-rw.csv',
      'data/template/account.fiscal.position-rw.csv',
      'data/template/account.tax-rw.csv',
    ],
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
