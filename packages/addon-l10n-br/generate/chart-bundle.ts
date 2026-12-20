/**
 * One-off generator for the Brazilian (l10n_br) chart deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_br template sources
 * and emits lib/chart-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-br/generate/chart-bundle.ts
 *
 * `ODOO_OLD` defaults to `<repo>/../odoo-old`.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_br/data/template/account.tax-br.csv
 *   addons/l10n_br/data/template/account.tax.group-br.csv
 *   addons/l10n_br/data/template/account.fiscal.position-br.csv
 *   addons/l10n_br/data/template/account.account-br.csv
 *   addons/l10n_br/data/template/account.depreciation.model-br.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, '@' columns are translations, nested '/' paths become sub-records
 * (one per row), and many2many strings are split on ',' (chart_template.py:
 * 654-657). Tax tags use TAX_TAG_DELIMITER '||' (chart_template.py:33,1344).
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_br');
const outFile = resolve(generatorDir, '../lib/chart-bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

function boolOf(value: string | undefined): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function numberOf(value: string | undefined): number | null {
  return value ? Number(value) : null;
}

function splitList(value: string | undefined, separator: string): string[] {
  return value ? value.split(separator).filter((item) => item !== '') : [];
}

function translated(
  en: string | undefined,
  pt: string | undefined,
): { en_US?: string; pt_BR?: string } {
  const result: { en_US?: string; pt_BR?: string } = {};
  if (en) result.en_US = en;
  if (pt) result.pt_BR = pt;
  return result;
}

function countryCodeOf(xmlid: string | undefined): string | null {
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  return (parts[parts.length - 1] ?? '').toUpperCase() || null;
}

/** Group a row's nested columns by path prefix, preserving column order. */
function nestedGroups(row: Record<string, string>): Record<string, Record<string, string>> {
  const groups: Record<string, Record<string, string>> = {};
  for (const [key, value] of Object.entries(row)) {
    const slash = key.indexOf('/');
    if (slash === -1 || !value) continue;
    const path = key.slice(0, slash);
    const field = key.slice(slash + 1);
    groups[path] ??= {};
    groups[path][field] = value;
  }
  return groups;
}

function topValues(row: Record<string, string>): Record<string, string> {
  const top: Record<string, string> = {};
  for (const [key, value] of Object.entries(row)) {
    if (key === 'id' || !value || key.includes('/')) continue;
    top[key] = value;
  }
  return top;
}

// --- account.account -------------------------------------------------------
const accountRows = await readCsv('data/template/account.account-br.csv');
const accounts = accountRows.map((row) => ({
  xmlid: row['id'],
  code: row['code'] || null,
  name: translated(row['name'], row['name@pt']),
  description: translated(row['description'], row['description@pt']),
  accountType: row['account_type'] ?? '',
  reconcile: boolOf(row['reconcile']),
  nonTrade: boolOf(row['non_trade']),
  depreciationModelXmlid: row['depreciation_model_id'] || null,
}));

// --- account.tax.group -----------------------------------------------------
const groupRows = await readCsv('data/template/account.tax.group-br.csv');
const taxGroups = groupRows.map((row) => ({
  xmlid: row['id'],
  name: translated(row['name'], row['name@pt']),
  countryCode: countryCodeOf(row['country_id']),
}));

// --- account.depreciation.model -------------------------------------------
const depreciationRows = await readCsv('data/template/account.depreciation.model-br.csv');
const depreciationModels = depreciationRows.map((row) => ({
  xmlid: row['id'],
  method: row['method'] ?? '',
  methodNumber: numberOf(row['method_number']),
  methodPeriod: numberOf(row['method_period']),
  methodProgressFactor: numberOf(row['method_progress_factor']),
}));

// --- account.fiscal.position ----------------------------------------------
const fiscalPositionRows = await readCsv('data/template/account.fiscal.position-br.csv');
const parsedFiscalPositions = new Map<
  string,
  { top: Record<string, string>; accountLinks: { srcXmlid: string; destXmlid: string }[] }
>();
let lastFiscalPositionId = '';
for (const row of fiscalPositionRows) {
  if (row['id']) {
    lastFiscalPositionId = row['id'];
    const entry = parsedFiscalPositions.get(lastFiscalPositionId) ?? {
      top: {},
      accountLinks: [],
    };
    Object.assign(entry.top, topValues(row));
    parsedFiscalPositions.set(lastFiscalPositionId, entry);
  }
  const entry = parsedFiscalPositions.get(lastFiscalPositionId);
  const link = nestedGroups(row)['account_ids'];
  if (entry && link?.['account_src_id'] && link?.['account_dest_id']) {
    entry.accountLinks.push({
      srcXmlid: link['account_src_id'],
      destXmlid: link['account_dest_id'],
    });
  }
}
const fiscalPositions = [...parsedFiscalPositions.entries()].map(([xmlid, entry]) => ({
  xmlid,
  sequence: entry.top['sequence'] ? Number(entry.top['sequence']) : 0,
  name: translated(entry.top['name'], entry.top['name@pt']),
  autoApply: boolOf(entry.top['auto_apply']) ?? false,
  vatRequired: boolOf(entry.top['vat_required']) ?? false,
  countryCode: countryCodeOf(entry.top['country_id']),
  fpType: entry.top['l10n_br_fp_type'] || null,
  accountLinks: entry.accountLinks,
}));

// --- account.tax -----------------------------------------------------------
const taxRows = await readCsv('data/template/account.tax-br.csv');
const parsedTaxes = new Map<
  string,
  { top: Record<string, string>; repartitionLines: Record<string, string>[] }
>();
let lastTaxId = '';
for (const row of taxRows) {
  if (row['id']) {
    lastTaxId = row['id'];
    const entry = parsedTaxes.get(lastTaxId) ?? { top: {}, repartitionLines: [] };
    Object.assign(entry.top, topValues(row));
    parsedTaxes.set(lastTaxId, entry);
  }
  const entry = parsedTaxes.get(lastTaxId);
  if (entry) {
    for (const group of Object.values(nestedGroups(row))) {
      entry.repartitionLines.push(group);
    }
  }
}
const taxes = [...parsedTaxes.entries()].map(([xmlid, entry]) => ({
  xmlid,
  active: boolOf(entry.top['active']),
  name: translated(entry.top['name'], ''),
  description: translated(entry.top['description'], entry.top['description@pt']),
  invoiceLabel: entry.top['invoice_label'] ? translated(entry.top['invoice_label'], '') : null,
  amount: numberOf(entry.top['amount']),
  typeTaxUse: entry.top['type_tax_use'] ?? '',
  priceIncludeOverride: entry.top['price_include_override'] || null,
  taxDiscount: boolOf(entry.top['tax_discount']),
  taxGroupXmlid: entry.top['tax_group_id'] || null,
  fiscalPositionXmlids: splitList(entry.top['fiscal_position_ids'], ','),
  originalTaxXmlids: splitList(entry.top['original_tax_ids'], ','),
  repartitionLines: entry.repartitionLines.map((line) => ({
    repartitionType: line['repartition_type'] ?? '',
    documentType: line['document_type'] ?? '',
    tagNames: splitList(line['tag_ids'], '||'),
    accountXmlid: line['account_id'] || null,
  })),
}));

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  depreciationModels: depreciationModels.length,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionAccountLinks: fiscalPositions.reduce((sum, fp) => sum + fp.accountLinks.length, 0),
  taxes: taxes.length,
  repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  tagNames: taxes.reduce(
    (sum, tax) => sum + tax.repartitionLines.reduce((n, line) => n + line.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 1200,
  taxGroups: 160,
  depreciationModels: 6,
  fiscalPositions: 4,
  fiscalPositionAccountLinks: 2,
  taxes: 323,
  repartitionLines: 1292,
  tagNames: 1158,
  fiscalPositionLinks: 15,
  originalTaxLinks: 16,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownGroupXmlids = new Set(taxGroups.map((group) => group.xmlid));
const knownFiscalPositionXmlids = new Set(fiscalPositions.map((fp) => fp.xmlid));
const knownTaxXmlids = new Set(taxes.map((tax) => tax.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFiscalPositionXmlids.has(fp)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
    }
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_br',
    template: 'br',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.tax-br.csv',
      'data/template/account.tax.group-br.csv',
      'data/template/account.fiscal.position-br.csv',
      'data/template/account.account-br.csv',
      'data/template/account.depreciation.model-br.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  depreciationModels,
  fiscalPositions,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
