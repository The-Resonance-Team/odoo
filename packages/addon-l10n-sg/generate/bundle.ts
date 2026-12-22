/**
 * One-off generator for the Singapore (l10n_sg) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_sg template sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-sg/generate/bundle.ts
 *
 * ODOO_OLD_ROOT defaults to ../odoo-old next to the repository root.
 *
 * Provenance (l10n_sg @ the pinned Odoo 20 checkout):
 *   data/template/account.account-sg.csv
 *   data/template/account.tax.group-sg.csv
 *   data/template/account.tax-sg.csv
 *   data/template/account.fiscal.position-sg.csv
 *   data/template/account.depreciation.model-sg.csv
 *   data/account.account.tag.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1400): empty values are
 * skipped, boolean columns are Python literals, and each slash path of a
 * row creates one x2many command. The tax repartition tag names are the
 * '||'-separated values the loader later resolves by name
 * (_deref_account_tags :1337-1344, TAX_TAG_DELIMITER :33).
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_ROOT ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_sg');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

interface SgRawTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, SgRawTax> {
  const res = new Map<string, SgRawTax>();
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

const accountRows = await readCsv('data/template/account.account-sg.csv');
const groupRows = await readCsv('data/template/account.tax.group-sg.csv');
const taxRows = await readCsv('data/template/account.tax-sg.csv');
const fiscalPositionRows = await readCsv('data/template/account.fiscal.position-sg.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-sg.csv');
const accountTagRows = await readCsv('data/account.account.tag.csv');

const accounts = accountRows.map((row) => ({
  xmlid: row['id'] ?? '',
  code: row['code'] ?? '',
  name: { en_US: row['name'] ?? '' },
  tagXmlids: splitList(row['tag_ids'] ?? '', ','),
  accountType: row['account_type'] ?? '',
  description: row['description'] || null,
  reconcile: boolOf(row['reconcile'] ?? ''),
  nonTrade: boolOf(row['non_trade'] ?? ''),
  active: boolOf(row['active'] ?? ''),
  parentXmlid: row['parent_id'] || null,
  depreciationModelXmlid: row['depreciation_model_id'] || null,
}));

const taxGroups = groupRows.map((row) => ({
  xmlid: row['id'] ?? '',
  name: { en_US: row['name'] ?? '' },
  countryCode: countryCodeOf(row['country_id'] ?? '') ?? '',
}));

const parsedTaxes = parseTaxCsv(taxRows);
const taxes = [...parsedTaxes.entries()].map(([xmlid, raw]) => ({
  xmlid,
  name: { en_US: raw.top['name'] ?? '' },
  active: boolOf(raw.top['active'] ?? ''),
  description: raw.top['description'] ? { en_US: raw.top['description'] } : null,
  invoiceLabel: raw.top['invoice_label'] ? { en_US: raw.top['invoice_label'] } : null,
  amount: raw.top['amount'] || null,
  amountType: raw.top['amount_type'] || 'percent',
  typeTaxUse: raw.top['type_tax_use'] ?? '',
  taxGroupXmlid: raw.top['tax_group_id'] || null,
  ublCiiTaxCategoryCode: raw.top['ubl_cii_tax_category_code'] || null,
  fiscalPositionXmlids: splitList(raw.top['fiscal_position_ids'] ?? '', ','),
  originalTaxXmlids: splitList(raw.top['original_tax_ids'] ?? '', ','),
  childrenTaxXmlids: splitList(raw.top['children_tax_ids'] ?? '', ','),
  repartitionLines: raw.repartition.map((line) => ({
    factorPercent: line['factor_percent'] || null,
    repartitionType: line['repartition_type'] ?? '',
    documentType: line['document_type'] ?? '',
    tagNames: splitList(line['tag_ids'] ?? '', '||'),
    accountXmlid: line['account_id'] || null,
    useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
  })),
}));

const fiscalPositions = fiscalPositionRows.map((row) => ({
  xmlid: row['id'] ?? '',
  name: { en_US: row['name'] ?? '' },
  autoApply: boolOf(row['auto_apply'] ?? ''),
  countryCode: countryCodeOf(row['country_id'] ?? ''),
}));

const depreciationModels = depreciationRows.map((row) => ({
  xmlid: row['id'] ?? '',
  method: row['method'] ?? '',
  methodNumber: row['method_number'] ?? '',
  methodPeriod: row['method_period'] ?? '',
  methodProgressFactor: row['method_progress_factor'] || null,
}));

const accountTags = accountTagRows.map((row) => ({
  xmlid: row['id'] ?? '',
  name: { en_US: row['name'] ?? '' },
  applicability: row['applicability'] ?? '',
  countryCode: countryCodeOf(row['country_id/id'] ?? ''),
}));

const tagNames = [
  ...new Set(taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
];
const accountTagXmlids = [...new Set(accounts.flatMap((account) => account.tagXmlids))];

const bundle = {
  accounts,
  accountTags,
  taxGroups,
  taxes,
  fiscalPositions,
  depreciationModels,
  tagNames,
  accountTagXmlids,
};

await Bun.write(outFile, JSON.stringify(bundle, null, 2) + '\n');

// --- pinned counts (fail loudly on drift) -----------------------------------
const count = (actual: number, expected: number, what: string): void => {
  if (actual !== expected) throw new Error(`${what}: expected ${expected}, got ${actual}`);
};
count(accounts.length, 223, 'accounts');
count(taxGroups.length, 5, 'tax groups');
count(taxes.length, 41, 'taxes');
count(taxes.filter((t) => t.amountType === 'group').length, 5, 'group taxes');
count(taxes.flatMap((t) => t.repartitionLines).length, 144, 'repartition lines');
count(tagNames.length, 14, 'distinct tax tag names');
count(fiscalPositions.length, 2, 'fiscal positions');
count(depreciationModels.length, 6, 'depreciation models');
count(accountTagXmlids.length, 7, 'distinct account tag xmlids');
count(accountTags.length, 4, 'account tag definitions');

for (const tax of taxes) {
  if (tax.amountType === 'group' && tax.childrenTaxXmlids.length === 0) {
    throw new Error(`group tax ${tax.xmlid} has no children`);
  }
  for (const child of tax.childrenTaxXmlids) {
    if (!parsedTaxes.has(child)) throw new Error(`${tax.xmlid} child ${child} is not a tax`);
  }
}
const accountXmlids = new Set(accounts.map((a) => a.xmlid));
for (const account of accounts) {
  if (account.parentXmlid && !accountXmlids.has(account.parentXmlid)) {
    throw new Error(`account ${account.xmlid} parent ${account.parentXmlid} is not an account`);
  }
  if (
    account.depreciationModelXmlid &&
    !depreciationModels.some((m) => m.xmlid === account.depreciationModelXmlid)
  ) {
    throw new Error(
      `account ${account.xmlid} depreciation model ${account.depreciationModelXmlid} is missing`,
    );
  }
}
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(
        `tax ${tax.xmlid} repartition account ${line.accountXmlid} is not an account`,
      );
    }
  }
}
