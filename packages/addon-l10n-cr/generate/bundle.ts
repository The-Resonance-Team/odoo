/**
 * One-off generator for the Costa Rica (l10n_cr) pure-behavior bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_cr sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-cr/generate/bundle.ts
 *
 * ODOO_OLD_DIR defaults to <repo>/../odoo-old and must contain addons/l10n_cr.
 * The generated file is deployment data: nothing reads odoo-old at runtime.
 * Run `bun fmt packages/addon-l10n-cr` afterwards: oxfmt formats the JSON.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const repoRoot = resolve(import.meta.dir, '../../..');
const odooOld = process.env['ODOO_OLD_DIR'] ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_cr');
const libDir = resolve(import.meta.dir, '../lib');

type TranslatedText = Record<string, string>;

const readText = (relative: string): Promise<string> => Bun.file(resolve(l10nDir, relative)).text();

const required = (value: string | undefined, what: string): string => {
  if (!value) throw new Error('missing ' + what);
  return value;
};

/** Odoo CSV translations: the bare column is en_US, field@lang columns are locales. */
const translated = (row: Record<string, string>, field: string): TranslatedText => {
  const out: TranslatedText = {};
  if (row[field]) out['en_US'] = row[field];
  for (const [key, value] of Object.entries(row)) {
    const at = key.indexOf('@');
    if (at === -1 || key.slice(0, at) !== field || !value) continue;
    out[key.slice(at + 1)] = value;
  }
  return out;
};

const boolOrNull = (value: string): boolean | null => {
  if (value === 'True' || value === 'true') return true;
  if (value === 'False' || value === 'false') return false;
  return null;
};

const intOrNull = (value: string): number | null => {
  if (value === '') return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) throw new Error('not an integer: ' + value);
  return parsed;
};

const splitXmlids = (value: string): string[] =>
  value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

const accountRows = toObjects(parseCsv(await readText('data/template/account.account-cr.csv')));
const accounts = accountRows.map((row) => ({
  xmlid: required(row['id'], 'account id'),
  name: translated(row, 'name'),
  code: required(row['code'], 'account code'),
  accountType: required(row['account_type'], 'account type'),
  reconcile: boolOrNull(row['reconcile'] ?? ''),
  taxXmlids: splitXmlids(row['tax_ids'] ?? ''),
}));

const taxGroupRows = toObjects(parseCsv(await readText('data/template/account.tax.group-cr.csv')));
const taxGroups = taxGroupRows.map((row) => {
  const countryXmlid = required(row['country_id'], 'tax group country');
  if (!countryXmlid.startsWith('base.')) {
    throw new Error('unexpected country xmlid: ' + countryXmlid);
  }
  return {
    xmlid: required(row['id'], 'tax group id'),
    name: translated(row, 'name'),
    countryCode: countryXmlid.slice('base.'.length).toUpperCase(),
  };
});

interface RepartitionLine {
  repartitionType: string;
  documentType: string;
  accountXmlid: string | null;
}

interface TaxRow {
  xmlid: string;
  name: TranslatedText;
  description: TranslatedText | null;
  invoiceLabel: TranslatedText | null;
  sequence: number | null;
  amount: string | null;
  amountType: string;
  typeTaxUse: string;
  taxGroupXmlid: string | null;
  fiscalPositionXmlids: string[];
  originalTaxXmlids: string[];
  repartitionLines: RepartitionLine[];
}

const taxRows = toObjects(parseCsv(await readText('data/template/account.tax-cr.csv')));
const taxes: TaxRow[] = [];
for (const row of taxRows) {
  if (row['id']) {
    const description = translated(row, 'description');
    const invoiceLabel = translated(row, 'invoice_label');
    taxes.push({
      xmlid: row['id'],
      name: translated(row, 'name'),
      description: Object.keys(description).length > 0 ? description : null,
      invoiceLabel: Object.keys(invoiceLabel).length > 0 ? invoiceLabel : null,
      sequence: intOrNull(row['sequence'] ?? ''),
      amount: row['amount'] ? row['amount'] : null,
      amountType: required(row['amount_type'], 'tax amount_type'),
      typeTaxUse: required(row['type_tax_use'], 'tax type_tax_use'),
      taxGroupXmlid: row['tax_group_id'] || null,
      fiscalPositionXmlids: splitXmlids(row['fiscal_position_ids'] ?? ''),
      originalTaxXmlids: splitXmlids(row['original_tax_ids'] ?? ''),
      repartitionLines: [],
    });
  }
  const current = taxes[taxes.length - 1];
  const repartitionType = row['repartition_line_ids/repartition_type'];
  if (!current || !repartitionType) continue;
  current.repartitionLines.push({
    repartitionType,
    documentType: required(row['repartition_line_ids/document_type'], 'repartition document_type'),
    accountXmlid: row['repartition_line_ids/account_id'] || null,
  });
}

const repartitionLines = taxes.flatMap((tax) => tax.repartitionLines);
const counts = {
  accounts: accounts.length,
  accountTypes: new Set(accounts.map((row) => row.accountType)).size,
  accountTaxLinks: accounts.reduce((sum, row) => sum + row.taxXmlids.length, 0),
  taxGroups: taxGroups.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  repartitionLines: repartitionLines.length,
  repartitionAccountLinks: repartitionLines.filter((line) => line.accountXmlid).length,
};

const EXPECTED: Record<string, number> = {
  accounts: 98,
  accountTypes: 9,
  accountTaxLinks: 1,
  taxGroups: 1,
  taxes: 2,
  percentTaxes: 2,
  repartitionLines: 8,
  repartitionAccountLinks: 4,
};
for (const [key, expected] of Object.entries(EXPECTED)) {
  const actual = counts[key as keyof typeof counts];
  if (actual !== expected)
    throw new Error('count drift: ' + key + ' = ' + actual + ', expected ' + expected);
}

const bundle = {
  provenance: {
    module: 'l10n_cr',
    template: 'cr',
    odooCommit: '67611077d3ee',
    sources: [
      'models/template_cr.py',
      'data/template/account.account-cr.csv',
      'data/template/account.tax-cr.csv',
      'data/template/account.tax.group-cr.csv',
    ],
    outOfScope: [
      'chart template loader: ORM record creation from the CSV data',
      'demo/demo_company.xml (ORM demo records and try_loading)',
      'i18n/ gettext catalogs (the CSV @es source strings are kept)',
      'views, reports and assets (the addon ships none)',
    ],
  },
  counts,
  accounts,
  taxGroups,
  taxes,
};

await Bun.write(resolve(libDir, 'bundle.json'), JSON.stringify(bundle, null, 2) + '\n');
process.stdout.write('wrote ' + libDir + '/bundle.json\n' + JSON.stringify(counts, null, 2) + '\n');
