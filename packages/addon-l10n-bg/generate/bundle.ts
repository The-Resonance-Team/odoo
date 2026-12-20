/**
 * One-off generator for the Bulgarian (l10n_bg) chart and tax bundle.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_bg template CSVs and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_PATH=/path/to/odoo-old bun run packages/addon-l10n-bg/generate/bundle.ts
 *
 * Provenance (odoo-old, addons/l10n_bg):
 *   data/template/account.account-bg.csv          (332 accounts)
 *   data/template/account.tax.group-bg.csv        (3 tax groups)
 *   data/template/account.tax-bg.csv              (25 taxes, 112 repartition lines)
 *   data/template/account.fiscal.position-bg.csv  (4 fiscal positions)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a non-empty id starts a
 * record, continuation rows append to the last one, empty values are skipped,
 * and a @lang column is a translation of the field before the @.
 * The generator asserts every count it was written against and fails loudly
 * on drift. The emitted JSON is then formatted by the repo formatter
 * (`bun fmt`), which collapses short arrays.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const LANG: Readonly<Record<string, string>> = { bg: 'bg_BG' };
const TAX_TAG_DELIMITER = '||';

export interface TranslatedText {
  en_US?: string;
  bg_BG?: string;
}

type Row = Record<string, string>;

function odooOldDir(): string {
  const env = process.env.ODOO_OLD_PATH;
  const repoRoot = resolve(import.meta.dir, '../../..');
  return env ? resolve(env) : resolve(repoRoot, '../odoo-old');
}

async function readCsv(relPath: string): Promise<Row[]> {
  const file = resolve(odooOldDir(), 'addons/l10n_bg', relPath);
  const text = await Bun.file(file).text();
  if (!text) throw new Error(`empty reference file ${file}`);
  return toObjects(parseCsv(text));
}

function translated(row: Row, field: string): TranslatedText {
  const text: Record<string, string> = {};
  if (row[field]) text.en_US = row[field];
  for (const [key, value] of Object.entries(row)) {
    const match = /^(.+)@([a-z_]+)$/.exec(key);
    if (!match || match[1] !== field || !value) continue;
    const lang = LANG[match[2] as string];
    if (!lang) throw new Error(`unmapped translation language @${match[2]}`);
    text[lang] = value;
  }
  return text as TranslatedText;
}

function boolOf(raw: string): boolean | null {
  if (raw === '') return null;
  if (raw === 'True' || raw === '1') return true;
  if (raw === 'False' || raw === '0') return false;
  throw new Error(`unexpected boolean ${raw}`);
}

function listOf(raw: string): string[] {
  return raw === ''
    ? []
    : raw
        .split(',')
        .map((value) => value.trim())
        .filter((value) => value !== '');
}

function tagNamesOf(raw: string): string[] {
  if (raw === '') return [];
  return raw
    .split(TAX_TAG_DELIMITER)
    .map((tag) => tag.trim().replace(/\s+/g, ' '))
    .filter((tag) => tag !== '');
}

function countryCodeOf(xmlid: string): string {
  const match = /^base\.([a-z]{2})$/.exec(xmlid);
  if (!match) throw new Error(`not a country xmlid: ${xmlid}`);
  return (match[1] as string).toUpperCase();
}

function sequenceOf(raw: string): number | null {
  return raw === '' ? null : Number(raw);
}

async function buildAccounts() {
  const rows = await readCsv('data/template/account.account-bg.csv');
  const accounts = rows.map((row) => ({
    xmlid: row.id as string,
    name: translated(row, 'name'),
    code: row.code as string,
    accountType: row.account_type as string,
    reconcile: boolOf(row.reconcile as string),
    nonTrade: boolOf(row.non_trade as string),
  }));
  if (accounts.length !== 332) throw new Error(`expected 332 accounts, got ${accounts.length}`);
  for (const account of accounts) {
    if (!account.xmlid.startsWith('l10n_bg_'))
      throw new Error(`unexpected account id ${account.xmlid}`);
    if (account.code === '') throw new Error(`account ${account.xmlid} has no code`);
  }
  if (rows.some((row) => row.tag_ids !== '')) throw new Error('account tag_ids no longer empty');
  return accounts;
}

async function buildTaxGroups() {
  const rows = await readCsv('data/template/account.tax.group-bg.csv');
  const groups = rows.map((row) => ({
    xmlid: row.id as string,
    name: translated(row, 'name'),
    countryCode: countryCodeOf(row.country_id as string),
  }));
  if (groups.length !== 3) throw new Error(`expected 3 tax groups, got ${groups.length}`);
  if (groups.some((group) => group.countryCode !== 'BG')) throw new Error('tax group is not BG');
  return groups;
}

interface TaxDraft {
  top: Row;
  repartition: Row[];
}

function groupTaxRows(rows: readonly Row[]): TaxDraft[] {
  const taxes: TaxDraft[] = [];
  for (const row of rows) {
    if (row.id) {
      taxes.push({ top: row, repartition: [] });
      continue;
    }
    const current = taxes[taxes.length - 1];
    if (!current) throw new Error('a continuation row has no tax');
    current.repartition.push(row);
  }
  return taxes;
}

async function buildTaxes() {
  const rows = await readCsv('data/template/account.tax-bg.csv');
  const drafts = groupTaxRows(rows);
  const taxes = drafts.map((draft) => {
    const { top } = draft;
    const lines = [top, ...draft.repartition]
      .filter((row) =>
        [
          'repartition_line_ids/factor_percent',
          'repartition_line_ids/repartition_type',
          'repartition_line_ids/document_type',
          'repartition_line_ids/tag_ids',
          'repartition_line_ids/account_id',
        ].some((key) => row[key]),
      )
      .map((row) => ({
        factorPercent: row['repartition_line_ids/factor_percent']
          ? Number(row['repartition_line_ids/factor_percent'])
          : 100,
        repartitionType: row['repartition_line_ids/repartition_type'] as string,
        documentType: row['repartition_line_ids/document_type'] as string,
        tagNames: tagNamesOf(row['repartition_line_ids/tag_ids'] as string),
        accountXmlid: row['repartition_line_ids/account_id'] || null,
      }));
    return {
      xmlid: top.id as string,
      sequence: sequenceOf(top.sequence as string),
      name: translated(top, 'name'),
      description: translated(top, 'description'),
      invoiceLabel: translated(top, 'invoice_label'),
      amount: top.amount as string,
      amountType: top.amount_type as string,
      typeTaxUse: top.type_tax_use as string,
      taxGroupXmlid: top.tax_group_id || null,
      active: boolOf(top.active as string),
      fiscalPositionXmlids: listOf(top.fiscal_position_ids as string),
      originalTaxXmlids: listOf(top.original_tax_ids as string),
      invoiceLegalNotes: top.invoice_legal_notes || null,
      repartitionLines: lines,
    };
  });
  if (taxes.length !== 25) throw new Error(`expected 25 taxes, got ${taxes.length}`);
  const repartitionLines = taxes.reduce((total, tax) => total + tax.repartitionLines.length, 0);
  if (repartitionLines !== 112) {
    throw new Error(`expected 112 repartition lines, got ${repartitionLines}`);
  }
  for (const tax of taxes) {
    if (!tax.taxGroupXmlid) throw new Error(`tax ${tax.xmlid} has no tax group`);
    if (tax.amountType !== 'percent') throw new Error(`tax ${tax.xmlid} is not percent`);
    if (tax.repartitionLines.length < 4) throw new Error(`tax ${tax.xmlid} has too few lines`);
  }
  return taxes;
}

async function buildFiscalPositions() {
  const rows = await readCsv('data/template/account.fiscal.position-bg.csv');
  const positions = rows.map((row) => ({
    xmlid: row.id as string,
    sequence: sequenceOf(row.sequence as string),
    name: translated(row, 'name'),
    autoApply: boolOf(row.auto_apply as string) ?? false,
    vatRequired: boolOf(row.vat_required as string) ?? false,
    countryXmlid: row.country_id || null,
    countryGroupXmlid: row.country_group_id || null,
  }));
  if (positions.length !== 4)
    throw new Error(`expected 4 fiscal positions, got ${positions.length}`);
  return positions;
}

export async function buildBundle(): Promise<Record<string, unknown>> {
  const [accounts, taxGroups, taxes, fiscalPositions] = await Promise.all([
    buildAccounts(),
    buildTaxGroups(),
    buildTaxes(),
    buildFiscalPositions(),
  ]);
  const accountXmlids = new Set(accounts.map((row) => row.xmlid));
  const groupXmlids = new Set(taxGroups.map((row) => row.xmlid));
  for (const tax of taxes) {
    if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
      throw new Error(`tax ${tax.xmlid} references missing group ${tax.taxGroupXmlid}`);
    }
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
        throw new Error(`tax ${tax.xmlid} references missing account ${line.accountXmlid}`);
      }
    }
  }
  const tagNames = [
    ...new Set(taxes.flatMap((tax) => tax.repartitionLines.flatMap((line) => line.tagNames))),
  ].sort();
  return { accounts, taxGroups, taxes, fiscalPositions, tagNames };
}

if (import.meta.main) {
  const bundle = await buildBundle();
  const out = resolve(import.meta.dir, '../lib/bundle.json');
  await Bun.write(out, `${JSON.stringify(bundle, null, 2)}\n`);
  process.stdout.write(`wrote ${out}\n`);
}
