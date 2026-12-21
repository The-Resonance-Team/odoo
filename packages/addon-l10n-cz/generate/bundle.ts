/**
 * One-off generator for the Czech (l10n_cz) chart bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_cz sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-cz/generate/bundle.ts
 *
 * Usage: bun run packages/addon-l10n-cz/generate/bundle.ts /path/to/odoo-old
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_cz/data/template/account.account-cz.csv
 *   addons/l10n_cz/data/template/account.tax-cz.csv
 *   addons/l10n_cz/data/template/account.tax.group-cz.csv
 *   addons/l10n_cz/data/template/account.fiscal.position-cz.csv
 *   addons/l10n_cz/data/template/account.depreciation.model-cz.csv
 *   addons/l10n_cz/data/l10n_cz.tax_office.csv
 *
 * Parsing mirrors account.chart.template._parse_csv: a row with an `id` starts
 * a record, following rows without one are continuations that append one
 * repartition line (tax) or one account mapping (fiscal position) each. Empty
 * values are skipped. The generator asserts every expected count and fails
 * loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const odooOld = Bun.argv[2];
if (!odooOld) throw new Error('usage: bun run .../generate/bundle.ts <odoo-old checkout>');
const l10nDir = resolve(odooOld, 'addons/l10n_cz');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');
const TAX_TAG_DELIMITER = '||';

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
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

function translated(base: string, cs: string): { en_US?: string; cs_CZ?: string } {
  const out: { en_US?: string; cs_CZ?: string } = {};
  if (base) out.en_US = base;
  if (cs) out.cs_CZ = cs;
  return out;
}

function splitList(value: string, separator = ','): string[] {
  if (!value) return [];
  return value.split(separator).filter((part) => part !== '');
}

function translatedOrNull(base: string, cs: string): { en_US?: string; cs_CZ?: string } | null {
  return base || cs ? translated(base, cs) : null;
}

// --- account.tax-cz.csv, with _parse_csv continuation semantics ---
interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const records = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!records.has(lastId)) records.set(lastId, { top: {}, repartition: [] });
      const record = records.get(lastId);
      if (record) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || !value || key.includes('/')) continue;
          record.top[key] = value;
        }
      }
    }
    const record = records.get(lastId);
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
  return records;
}

const taxRows = await readCsv('data/template/account.tax-cz.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const record = parsedTaxes.get(xmlid);
  if (!record) throw new Error(`internal: missing parsed tax ${xmlid}`);
  const top = record.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@cs'] ?? ''),
    description: translatedOrNull(top['description'] ?? '', top['description@cs'] ?? ''),
    invoiceLabel: translatedOrNull(top['invoice_label'] ?? '', top['invoice_label@cs'] ?? ''),
    invoiceLegalNotes: top['invoice_legal_notes'] || null,
    taxScope: top['tax_scope'] || null,
    typeTaxUse: top['type_tax_use'] ?? '',
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? ''),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? ''),
    repartitionLines: record.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      factor: line['factor'] ?? null,
      accountXmlid: line['account_id'] || null,
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
    })),
  };
});

// --- account.tax.group-cz.csv ---
const taxGroups = (await readCsv('data/template/account.tax.group-cz.csv')).map((row) => ({
  xmlid: row['id'] as string,
  name: translated(row['name'] ?? '', row['name@cs'] ?? ''),
  countryCode: countryCodeOf(row['country_id'] ?? ''),
}));

// --- account.fiscal.position-cz.csv ---
const fiscalPositionRows = await readCsv('data/template/account.fiscal.position-cz.csv');
const fiscalPositions: {
  xmlid: string;
  sequence: number;
  name: { en_US?: string; cs_CZ?: string };
  autoApply: boolean;
  vatRequired: boolean;
  countryCode: string | null;
  countryGroupXmlid: string | null;
  accountMappings: { srcXmlid: string; destXmlid: string }[];
}[] = [];
let currentFiscalPosition: (typeof fiscalPositions)[number] | null = null;
for (const row of fiscalPositionRows) {
  if (row['id']) {
    currentFiscalPosition = {
      xmlid: row['id'],
      sequence: Number(row['sequence'] ?? '0'),
      name: translated(row['name'] ?? '', row['name@cs'] ?? ''),
      autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
      vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
      countryCode: countryCodeOf(row['country_id'] ?? ''),
      countryGroupXmlid: row['country_group_id'] || null,
      accountMappings: [],
    };
    fiscalPositions.push(currentFiscalPosition);
  }
  const src = row['account_ids/account_src_id'];
  const dest = row['account_ids/account_dest_id'];
  if (currentFiscalPosition && src) {
    currentFiscalPosition.accountMappings.push({ srcXmlid: src, destXmlid: dest ?? '' });
  }
}

// --- account.account-cz.csv ---
const accounts = (await readCsv('data/template/account.account-cz.csv')).map((row) => ({
  xmlid: row['id'] as string,
  name: translated(row['name'] ?? '', row['name@cs'] ?? ''),
  code: row['code'] ?? '',
  accountType: row['account_type'] ?? '',
  reconcile: boolOf(row['reconcile'] ?? ''),
  nonTrade: boolOf(row['non_trade'] ?? ''),
  description: translatedOrNull(row['description'] ?? '', row['description@cs'] ?? ''),
  taxXmlids: splitList(row['tax_ids'] ?? ''),
  depreciationModelXmlid: row['depreciation_model_id'] || null,
}));

// --- account.depreciation.model-cz.csv ---
const depreciationModels = (await readCsv('data/template/account.depreciation.model-cz.csv')).map(
  (row) => ({
    xmlid: row['id'] as string,
    method: row['method'] ?? '',
    methodNumber: Number(row['method_number'] ?? '0'),
    methodPeriod: Number(row['method_period'] ?? '0'),
    methodProgressFactor: row['method_progress_factor'] || null,
  }),
);

// --- l10n_cz.tax_office.csv ---
const taxOffices = (await readCsv('data/l10n_cz.tax_office.csv')).map((row) => ({
  xmlid: row['id'] as string,
  workplaceCode: Number(row['workplace_code']),
  code: Number(row['code']),
  name: row['name'] ?? '',
  region: row['region'] ?? '',
}));

// Distinct tax tag names, in first-seen order.
const tagNames: string[] = [];
const seenTags = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const name of line.tagNames) {
      if (seenTags.has(name)) continue;
      seenTags.add(name);
      tagNames.push(name);
    }
  }
}

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionAccountMappings: fiscalPositions.reduce(
    (n, fp) => n + fp.accountMappings.length,
    0,
  ),
  taxes: taxes.length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  groupTaxes: taxes.filter((tax) => tax.amountType === 'group').length,
  repartitionLines: taxes.reduce((n, tax) => n + tax.repartitionLines.length, 0),
  tagNames: tagNames.length,
  depreciationModels: depreciationModels.length,
  taxOffices: taxOffices.length,
};

// Expected counts read from the pinned sources on 2026-12-21; a source change
// must be re-verified, never silently regenerated.
const expected = {
  accountRows: 322,
  taxGroups: 4,
  fiscalPositions: 4,
  fiscalPositionAccountMappings: 4,
  taxes: 32,
  percentTaxes: 32,
  groupTaxes: 0,
  repartitionLines: 148,
  tagNames: 38,
  depreciationModels: 6,
  taxOffices: 214,
};
for (const [key, value] of Object.entries(expected)) {
  const actual = counts[key as keyof typeof counts];
  if (actual !== value) throw new Error(`count drift for ${key}: expected ${value}, got ${actual}`);
}

const bundle = {
  provenance: {
    source: 'odoo-old (Odoo 20) commit 67611077d3ee',
    files: [
      'addons/l10n_cz/data/template/account.account-cz.csv',
      'addons/l10n_cz/data/template/account.tax-cz.csv',
      'addons/l10n_cz/data/template/account.tax.group-cz.csv',
      'addons/l10n_cz/data/template/account.fiscal.position-cz.csv',
      'addons/l10n_cz/data/template/account.depreciation.model-cz.csv',
      'addons/l10n_cz/data/l10n_cz.tax_office.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  depreciationModels,
  taxOffices,
  tagNames,
};

// The committed JSON is formatted by the repo formatter; run `bun fmt` after
// regenerating so the data file stays lint-clean.
await Bun.write(outFile, JSON.stringify(bundle, null, 2) + '\n');
