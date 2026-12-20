/**
 * One-off generator for the Norway chart/tax deployment bundle.
 *
 * Reads the pinned odoo-old l10n_no template sources and emits lib/bundle.json.
 * Run from the repository root:
 *
 *   ODOO_OLD_PATH=/path/to/odoo-old bun run packages/addon-l10n-no/generate/bundle.ts
 *
 * ODOO_OLD_PATH defaults to ../odoo-old next to this repository.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_no/data/template/account.account-no.csv (746 accounts)
 *   addons/l10n_no/data/template/account.tax.group-no.csv (5 groups)
 *   addons/l10n_no/data/template/account.tax-no.csv (31 taxes)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): top-level values are
 * read from rows with an id, '/' columns create one sub-record per path per
 * row, '@' columns are translations and empty values are skipped.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const odooOld = process.env.ODOO_OLD_PATH ?? resolve(import.meta.dir, '../../../../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_no');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

interface ParsedRow {
  /** Non-relational values from rows carrying an id, '@' translations included. */
  top: Record<string, string>;
  subRecords: Record<string, string>[];
}

function parseTemplateRows(rows: Record<string, string>[]): Map<string, ParsedRow> {
  const result = new Map<string, ParsedRow>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!result.has(lastId)) {
        result.set(lastId, { top: {}, subRecords: [] });
      }
      const parsed = result.get(lastId) as ParsedRow;
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value || key.includes('/')) continue;
        parsed.top[key] = value;
      }
    }
    if (!lastId) continue;
    const parsed = result.get(lastId) as ParsedRow;
    const createdPaths = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      const slash = key.indexOf('/');
      if (slash < 0 || !value) continue;
      const path = key.slice(0, slash);
      const fieldName = key.slice(slash + 1);
      if (!createdPaths.has(path)) {
        createdPaths.add(path);
        parsed.subRecords.push({});
      }
      const target = parsed.subRecords[parsed.subRecords.length - 1] as Record<string, string>;
      target[fieldName] = value;
    }
  }
  return result;
}

interface TranslatedText {
  en_US?: string;
  nb_NO?: string;
}

function translated(text: Record<string, string>, field: string): TranslatedText | null {
  const value: TranslatedText = {};
  if (text[field]) value.en_US = text[field];
  if (text[`${field}@nb_NO`]) value.nb_NO = text[`${field}@nb_NO`];
  return Object.keys(value).length > 0 ? value : null;
}

const splitList = (value: string | undefined): string[] =>
  (value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

const boolOf = (value: string | undefined): boolean | null =>
  value === undefined || value === '' ? null : value === 'True';

const accountRows = await readCsv('data/template/account.account-no.csv');
const groupRows = await readCsv('data/template/account.tax.group-no.csv');
const taxRows = await readCsv('data/template/account.tax-no.csv');

const accounts = accountRows.map((row) => ({
  xmlid: row['id'] as string,
  code: row['code'] as string,
  name: translated(row, 'name') ?? {},
  accountType: row['account_type'] as string,
  tagNames: splitList(row['tag_ids']),
  reconcile: boolOf(row['reconcile']),
  nonTrade: boolOf(row['non_trade']),
}));

const taxGroups = groupRows.map((row) => {
  const countryRef = row['country_id'] as string;
  if (!countryRef.startsWith('base.')) {
    throw new Error(`unexpected tax-group country ref ${countryRef}`);
  }
  return {
    xmlid: row['id'] as string,
    name: translated(row, 'name') ?? {},
    countryCode: countryRef.slice('base.'.length).toUpperCase(),
  };
});

const parsedTaxes = parseTemplateRows(taxRows);
const taxes = [...parsedTaxes.entries()].map(([xmlid, parsed]) => ({
  xmlid,
  name: translated(parsed.top, 'name') ?? {},
  description: translated(parsed.top, 'description'),
  invoiceLabel: translated(parsed.top, 'invoice_label'),
  amount: parsed.top['amount'] ?? null,
  amountType: parsed.top['amount_type'] ?? 'percent',
  typeTaxUse: parsed.top['type_tax_use'] as string,
  taxGroupXmlid: parsed.top['tax_group_id'] || null,
  standardCode: parsed.top['l10n_no_standard_code'] || null,
  active: boolOf(parsed.top['active']) ?? true,
  repartitionLines: parsed.subRecords.map((line) => ({
    repartitionType: line['repartition_type'] as string,
    documentType: line['document_type'] as string,
    accountXmlid: line['account_id'] || null,
    factorPercent: line['factor_percent'] || null,
    tagNames: splitList(line['tag_ids']),
  })),
}));

const tagNames = [
  ...new Set(taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
].sort();

if (accounts.length !== 746) throw new Error(`expected 746 accounts, got ${accounts.length}`);
if (taxGroups.length !== 5) throw new Error(`expected 5 tax groups, got ${taxGroups.length}`);
if (taxes.length !== 32) throw new Error(`expected 32 taxes, got ${taxes.length}`);
const repartitionCount = taxes.reduce((count, tax) => count + tax.repartitionLines.length, 0);
if (repartitionCount !== 148) {
  throw new Error(`expected 148 repartition lines, got ${repartitionCount}`);
}

const accountXmlids = new Set(accounts.map((account) => account.xmlid));
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`tax ${tax.xmlid} references unknown account ${line.accountXmlid}`);
    }
  }
}
const taxXmlids = new Set(taxes.map((tax) => tax.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !taxGroups.some((group) => group.xmlid === tax.taxGroupXmlid)) {
    throw new Error(`tax ${tax.xmlid} references unknown group ${tax.taxGroupXmlid}`);
  }
}

const bundle = { accounts, taxGroups, taxes, tagNames };
await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
console.warn(
  `wrote ${outFile}: ${accounts.length} accounts, ${taxGroups.length} tax groups, ` +
    `${taxes.length} taxes, ${repartitionCount} repartition lines, ${tagNames.length} tags ` +
    `(${taxXmlids.size} tax xmlids)`,
);
