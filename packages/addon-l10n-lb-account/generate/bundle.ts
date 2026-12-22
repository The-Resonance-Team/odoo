// One-off generator for lib/bundle.json: reads the pinned Odoo 20 sources of
// l10n_lb_account and writes the typed deployment data. It is not part of the
// runtime package and never runs in a test or app.
//
// Usage: bun generate/bundle.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseCsvTable } from './csv';

const ODOO_OLD = process.env.ODOO_OLD ?? '/home/xiro/workspace/odoo-rewrite/odoo-old';
const ADDON = join(ODOO_OLD, 'addons/l10n_lb_account');
const TEMPLATE = join(ADDON, 'data/template');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../lib/bundle.json');
const ODOO_COMMIT = '67611077d3ee';

interface TranslatedText {
  en_US?: string;
  ar_001?: string;
}

const readCsv = (file: string) => parseCsvTable(readFileSync(join(TEMPLATE, file), 'utf8'));
const text = (row: Record<string, string>, field: string): TranslatedText => {
  const value: TranslatedText = {};
  if (row[field]) value.en_US = row[field];
  if (row[`${field}@ar_001`]) value.ar_001 = row[`${field}@ar_001`];
  return value;
};
const nullableText = (row: Record<string, string>, field: string): TranslatedText | null => {
  const value = text(row, field);
  return Object.keys(value).length === 0 ? null : value;
};
const bool = (value: string): boolean | null =>
  value === ''
    ? null
    : value === 'True'
      ? true
      : value === 'False'
        ? false
        : fail(`bad bool ${value}`);
const list = (value: string): string[] =>
  value === ''
    ? []
    : value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
const countryCode = (value: string): string | null =>
  value === '' ? null : value.replace(/^base\./, '').toUpperCase();
const fail = (message: string): never => {
  throw new Error(message);
};

// account.account-lb.csv: header + 212 inactive groups (lines 2-213) and 373
// active accounts (lines 214-586), each child of a group.
const accountTable = readCsv('account.account-lb.csv');
const accounts = accountTable.rows.map((row) => ({
  xmlid: row.id!,
  parentXmlid: row.parent_id || null,
  active: bool(row.active!),
  name: text(row, 'name'),
  code: row.code!,
  accountType: row.account_type!,
  reconcile: bool(row.reconcile!),
  nonTrade: bool(row.non_trade!),
}));

// account.tax.group-lb.csv (3 groups, every one on base.lb).
const taxGroups = readCsv('account.tax.group-lb.csv').rows.map((row) => ({
  xmlid: row.id!,
  name: text(row, 'name'),
  countryCode: countryCode(row.country_id!)!,
}));

// account.fiscal.position-lb.csv (2 positions). vat_required and active are not
// CSV columns: they are the account.fiscal.position model defaults (False/True).
const fiscalPositions = readCsv('account.fiscal.position-lb.csv').rows.map((row) => ({
  xmlid: row.id!,
  name: text(row, 'name'),
  sequence: Number(row.sequence || '0'),
  autoApply: row.auto_apply === '1',
  vatRequired: false,
  active: true,
  countryCode: countryCode(row.country_id!),
}));

// account.tax-lb.csv: 5 taxes, each with an inline first repartition line and
// three continuation rows (empty id). include_base_amount is not a CSV column:
// it is the account.tax model default False.
interface Repartition {
  repartitionType: string;
  documentType: string;
  accountXmlid: string | null;
}
interface Tax {
  xmlid: string;
  name: TranslatedText;
  taxScope: string | null;
  typeTaxUse: string;
  amount: string | null;
  amountType: string;
  description: TranslatedText | null;
  invoiceLabel: TranslatedText | null;
  taxGroupXmlid: string | null;
  fiscalPositionXmlids: string[];
  originalTaxXmlids: string[];
  includeBaseAmount: boolean;
  repartitionLines: Repartition[];
}
const taxes: Tax[] = [];
for (const row of readCsv('account.tax-lb.csv').rows) {
  const repartition: Repartition = {
    repartitionType: row['repartition_line_ids/repartition_type']!,
    documentType: row['repartition_line_ids/document_type']!,
    accountXmlid: row['repartition_line_ids/account_id'] || null,
  };
  if (row.id) {
    taxes.push({
      xmlid: row.id,
      name: text(row, 'name'),
      taxScope: row.tax_scope || null,
      typeTaxUse: row.type_tax_use!,
      amount: row.amount || null,
      amountType: row.amount_type!,
      description: nullableText(row, 'description'),
      invoiceLabel: nullableText(row, 'invoice_label'),
      taxGroupXmlid: row.tax_group_id || null,
      fiscalPositionXmlids: list(row.fiscal_position_ids!),
      originalTaxXmlids: list(row.original_tax_ids!),
      includeBaseAmount: false,
      repartitionLines: [repartition],
    });
  } else {
    taxes.at(-1)?.repartitionLines.push(repartition);
  }
}

// Fail-closed integrity checks over the generated data.
const accountByXmlid = new Map(accounts.map((row) => [row.xmlid, row]));
if (new Set(accounts.map((row) => row.xmlid)).size !== accounts.length)
  fail('duplicate account xmlid');
if (new Set(accounts.map((row) => row.code)).size !== accounts.length)
  fail('duplicate account code');
for (const account of accounts) {
  if (account.parentXmlid !== null && !accountByXmlid.has(account.parentXmlid)) {
    fail(`missing account parent ${account.parentXmlid}`);
  }
}
for (const account of accounts) {
  const seen = new Set<string>([account.xmlid]);
  let parent = account.parentXmlid;
  while (parent !== null) {
    if (seen.has(parent)) fail(`account parent cycle at ${account.xmlid}`);
    seen.add(parent);
    parent = accountByXmlid.get(parent)?.parentXmlid ?? null;
  }
}
const taxXmlids = new Set(taxes.map((tax) => tax.xmlid));
const groupXmlids = new Set(taxGroups.map((group) => group.xmlid));
const positionXmlids = new Set(fiscalPositions.map((position) => position.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid !== null && !groupXmlids.has(tax.taxGroupXmlid)) {
    fail(`missing tax group ${tax.taxGroupXmlid}`);
  }
  for (const xmlid of tax.fiscalPositionXmlids) {
    if (!positionXmlids.has(xmlid)) fail(`missing fiscal position ${xmlid}`);
  }
  for (const xmlid of tax.originalTaxXmlids) {
    if (!taxXmlids.has(xmlid)) fail(`missing original tax ${xmlid}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid !== null && !accountByXmlid.has(line.accountXmlid)) {
      fail(`missing repartition account ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    odooCommit: ODOO_COMMIT,
    sources: [
      'models/template_lb.py',
      'data/template/account.account-lb.csv',
      'data/template/account.tax.group-lb.csv',
      'data/template/account.fiscal.position-lb.csv',
      'data/template/account.tax-lb.csv',
    ],
  },
  counts: {
    accountRows: accounts.length,
    accountGroups: accounts.filter((row) => row.active === false).length,
    accountLeaves: accounts.filter((row) => row.active === true).length,
    taxGroups: taxGroups.length,
    fiscalPositions: fiscalPositions.length,
    taxes: taxes.length,
    repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
    fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
    originalTaxLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
  },
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
};

writeFileSync(OUT, `${JSON.stringify(bundle, null, 2)}\n`);
// lib/bundle.json is committed formatted; run `bun fmt lib/bundle.json` after
// regenerating so the data file keeps the repository's JSON style.
process.stdout.write(`wrote ${OUT}: ${JSON.stringify(bundle.counts)}\n`);
