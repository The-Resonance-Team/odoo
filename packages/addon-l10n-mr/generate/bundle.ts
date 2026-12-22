/**
 * One-off generator for the Mauritania (l10n_mr) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_mr template sources and emits
 * lib/bundle.json. Run from anywhere in the repository:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-mr/generate/bundle.ts
 *
 * ODOO_OLD_ROOT defaults to ../odoo-old next to the repository root.
 *
 * Provenance:
 *   addons/l10n_mr/data/template/account.account-mr.csv (614 rows)
 *   addons/l10n_mr/data/template/account.tax.group-mr.csv (4 groups)
 *   addons/l10n_mr/data/template/account.tax-mr.csv (15 taxes, 60 lines)
 *   addons/l10n_mr/data/template/account.fiscal.position-mr.csv (2 positions)
 *   addons/l10n_mr/data/template/account.depreciation.model-mr.csv (4 models)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one `repartition_line_ids` entry each. Empty values are skipped.
 * Tax tags split on TAX_TAG_DELIMITER '||' (:33, :1344); the data carries at
 * most one tag per line.
 *
 * account_tax_report_data.xml is NOT parsed here: it holds only account.report
 * records (no account.account.tag), so it contributes no tax tags. The report
 * structure is generated separately by generate/report.ts.
 *
 * The generator asserts every expected count and reference and fails loudly
 * on drift. Re-run `bun fmt lib/bundle.json` after regenerating.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOldRoot = process.env.ODOO_OLD_ROOT ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOldRoot, 'addons/l10n_mr');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

const TAX_TAG_DELIMITER = '||';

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

function translated(base: string, fr: string): { en_US?: string; fr_FR?: string } {
  const out: { en_US?: string; fr_FR?: string } = {};
  if (base) out.en_US = base;
  if (fr) out.fr_FR = fr;
  return out;
}

function splitList(value: string, separator: string): readonly string[] {
  if (!value) return [];
  return value.split(separator).filter((entry) => entry !== '');
}
interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const parsed = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!parsed.has(lastId)) parsed.set(lastId, { top: {}, repartition: [] });
      const record = parsed.get(lastId);
      if (record) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          record.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const record = parsed.get(lastId);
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
  return parsed;
}

const accountRows = await readCsv('data/template/account.account-mr.csv');
const groupRows = await readCsv('data/template/account.tax.group-mr.csv');

const taxRows = await readCsv('data/template/account.tax-mr.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-mr.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-mr.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const record = parsedTaxes.get(xmlid);
  if (!record) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = record.top;
  return {
    xmlid,
    sequence: top['sequence'] ?? null,
    name: translated(top['name'] ?? '', top['name@fr'] ?? ''),
    description:
      top['description'] || top['description@fr']
        ? translated(top['description'] ?? '', top['description@fr'] ?? '')
        : null,
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@fr']
        ? translated(top['invoice_label'] ?? '', top['invoice_label@fr'] ?? '')
        : null,
    priceInclude: boolOf(top['price_include'] ?? '') ?? false,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    taxGroupXmlid: top['tax_group_id'] || null,
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    // The MR tax CSV has no include_base_amount column: Odoo default false.
    includeBaseAmount: false,
    repartitionLines: record.repartition.map((line) => ({
      factorPercent: line['factor_percent'] ?? '100',
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((row) => ({
  xmlid: row['id'] as string,
  name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
  countryCode: countryCodeOf(row['country_id'] ?? '') ?? 'MR',
}));

const fiscalPositions = fpRows.map((row) => ({
  xmlid: row['id'] as string,
  name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
  autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(row['country_id'] ?? ''),
  countryGroupXmlid: row['country_group_id'] || null,
}));

const depreciationModels = depreciationRows.map((row) => ({
  xmlid: row['id'] as string,
  method: row['method'] ?? '',
  methodNumber: row['method_number'] ?? null,
  methodPeriod: row['method_period'] ?? null,
  methodProgressFactor: row['method_progress_factor'] || null,
}));

const accounts = accountRows.map((row) => ({
  xmlid: row['id'] as string,
  name: translated(row['name'] ?? '', row['name@fr'] ?? ''),
  code: row['code'] ?? '',
  accountType: row['account_type'] ?? '',
  reconcile: boolOf(row['reconcile'] ?? ''),
  nonTrade: boolOf(row['non_trade'] ?? ''),
  depreciationModelXmlid: row['depreciation_model_id'] || null,
}));
const tagNames: string[] = [];
const seenTags = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const name of line.tagNames) {
      if (!seenTags.has(name)) {
        seenTags.add(name);
        tagNames.push(name);
      }
    }
  }
}

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  depreciationModels: depreciationModels.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  groupTaxes: taxes.filter((tax) => tax.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  tagNames: tagNames.length,
  alternativeLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
  accountsWithDepreciationModel: accounts.filter((row) => row.depreciationModelXmlid).length,
};

// Self-verification: fail loudly on drift from the audited source counts.
const expected: Record<keyof typeof counts, number> = {
  accountRows: 613,
  taxGroups: 4,
  fiscalPositions: 2,
  depreciationModels: 4,
  taxes: 15,
  percentTaxes: 15,
  groupTaxes: 0,
  repartitionLines: 60,
  tagNames: 9,
  alternativeLinks: 7,
  fiscalPositionLinks: 14,
  accountsWithDepreciationModel: 15,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Every reference must resolve to a row of the same bundle.
const knownAccounts = new Set(accounts.map((row) => row.xmlid));
const knownTaxes = new Set(taxXmlids);
const knownGroups = new Set(taxGroups.map((row) => row.xmlid));
const knownPositions = new Set(fiscalPositions.map((row) => row.xmlid));
const knownDepreciation = new Set(depreciationModels.map((row) => row.xmlid));
if (knownAccounts.size !== accounts.length) throw new Error('duplicate account xmlid');
if (knownTaxes.size !== taxes.length) throw new Error('duplicate tax xmlid');
for (const account of accounts) {
  if (account.depreciationModelXmlid && !knownDepreciation.has(account.depreciationModelXmlid)) {
    throw new Error(
      `dangling depreciation_model_id: ${account.xmlid} -> ${account.depreciationModelXmlid}`,
    );
  }
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroups.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxes.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const position of tax.fiscalPositionXmlids) {
    if (!knownPositions.has(position)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${position}`);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccounts.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_mr',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-mr.csv',
      'data/template/account.tax.group-mr.csv',
      'data/template/account.tax-mr.csv',
      'data/template/account.fiscal.position-mr.csv',
      'data/template/account.depreciation.model-mr.csv',
    ],
    reportXml: 'data/account_tax_report_data.xml (not parsed here: no account.account.tag records)',
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  depreciationModels,
  taxes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
