/**
 * One-off generator for the Colombia (l10n_co) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_co template
 * sources and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-co/generate/bundle.ts
 *
 * Set ODOO_OLD to the odoo-old checkout when it is not a sibling of this
 * repository. The generated bundle is committed: nothing reads odoo-old at
 * runtime.
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (odoo-old/addons/account/models/chart_template.py): empty values are
 * skipped (the ORM default applies), an empty first column continues the
 * previous record, and "field/subfield" columns fill a one2many.
 *
 * The generator asserts every expected count and the bundle's referential
 * integrity, and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooRoot, 'addons/l10n_co');
const outFile = resolve(generatorDir, '../lib/bundle.json');

const ODOO_COMMIT = '67611077d3ee';

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function splitList(value: string, sep: string): string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

interface TranslatedText {
  en_US?: string;
  es?: string;
}

function translated(base: string, extra: string): TranslatedText {
  const out: TranslatedText = {};
  if (base) out.en_US = base;
  if (extra) out.es = extra;
  return out;
}

function translatedOrNull(base: string, extra: string): TranslatedText | null {
  const text = translated(base, extra);
  return Object.keys(text).length === 0 ? null : text;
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

/** Splits the tax CSV into one record per id, with its one2many lines. */
function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const res = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!res.has(lastId)) res.set(lastId, { top: {}, repartition: [] });
    }
    if (!lastId) continue;
    const rec = res.get(lastId);
    if (!rec) continue;
    const line: Record<string, string> = {};
    const prefixes = new Set<string>();
    for (const [key, value] of Object.entries(row)) {
      if (!value || key === 'id') continue;
      const slash = key.indexOf('/');
      if (slash === -1) {
        if (row['id']) rec.top[key] = value;
        continue;
      }
      prefixes.add(key.slice(0, slash));
      line[key.slice(slash + 1)] = value;
    }
    if (prefixes.size > 1) throw new Error('multi-path CSV row: ' + [...prefixes].join(','));
    if (Object.keys(line).length > 0) rec.repartition.push(line);
  }
  return res;
}

const accountRows = await readCsv('data/template/account.account-co.csv');
const groupRows = await readCsv('data/template/account.tax.group-co.csv');
const taxRows = await readCsv('data/template/account.tax-co.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-co.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  parentXmlid: r['parent_id'] || null,
  active: boolOf(r['active'] ?? ''),
  code: r['code'] as string,
  name: translated(r['name'] ?? '', r['name@es'] ?? ''),
  description: translatedOrNull(r['description'] ?? '', r['description@es'] ?? ''),
  reconcile: boolOf(r['reconcile'] ?? ''),
  accountType: r['account_type'] as string,
  taxXmlids: splitList(r['tax_ids'] ?? '', ','),
  depreciationModelXmlid: r['depreciation_model_id'] || null,
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@es'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'CO',
}));

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error('missing parsed tax ' + xmlid);
  const t = rec.top;
  return {
    xmlid,
    sequence: Number(t['sequence']),
    name: translated(t['name'] ?? '', t['name@es'] ?? ''),
    amount: t['amount'] ? t['amount'] : null,
    amountType: t['amount_type'] || 'percent',
    typeTaxUse: t['type_tax_use'] ?? '',
    taxGroupXmlid: t['tax_group_id'] || null,
    active: boolOf(t['active'] ?? ''),
    childrenTaxXmlids: splitList(t['children_tax_ids'] ?? '', ','),
    description: translatedOrNull(t['description'] ?? '', t['description@es'] ?? ''),
    invoiceLabel: translatedOrNull(t['invoice_label'] ?? '', ''),
    priceIncludeOverride: t['price_include_override'] || null,
    fiscalPositionXmlids: splitList(t['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(t['original_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      accountXmlid: line['account_id'] || null,
      factorPercent: line['factor_percent'] || null,
    })),
  };
});

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'] as string,
  method: r['method'] as string,
  methodNumber: Number(r['method_number']),
  methodPeriod: Number(r['method_period']),
  methodProgressFactor: r['method_progress_factor'] || null,
}));

const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  depreciationModels: depreciationModels.length,
  accountTaxLinks: accounts.reduce((n, a) => n + a.taxXmlids.length, 0),
  taxChildrenLinks: taxes.reduce((n, t) => n + t.childrenTaxXmlids.length, 0),
  repartitionAccountLinks: taxes.reduce(
    (n, t) => n + t.repartitionLines.filter((l) => l.accountXmlid).length,
    0,
  ),
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 801,
  taxGroups: 45,
  taxes: 71,
  percentTaxes: 65,
  groupTaxes: 6,
  repartitionLines: 262,
  depreciationModels: 5,
  accountTaxLinks: 54,
  taxChildrenLinks: 12,
  repartitionAccountLinks: 114,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error('count drift: ' + key + ' = ' + counts[key] + ', expected ' + expected[key]);
  }
}

const known = {
  accounts: new Set(accounts.map((a) => a.xmlid)),
  taxes: new Set(taxXmlids),
  taxGroups: new Set(taxGroups.map((g) => g.xmlid)),
  depreciation: new Set(depreciationModels.map((d) => d.xmlid)),
};
if (known.accounts.size !== accounts.length) throw new Error('duplicate account xmlid');
if (known.taxes.size !== taxes.length) throw new Error('duplicate tax xmlid');
if (known.taxGroups.size !== taxGroups.length) throw new Error('duplicate tax group xmlid');
for (const a of accounts) {
  if (a.parentXmlid && !known.accounts.has(a.parentXmlid))
    throw new Error('dangling parent_id: ' + a.xmlid + ' -> ' + a.parentXmlid);
  for (const t of a.taxXmlids)
    if (!known.taxes.has(t)) throw new Error('dangling tax_ids: ' + a.xmlid + ' -> ' + t);
  if (a.depreciationModelXmlid && !known.depreciation.has(a.depreciationModelXmlid))
    throw new Error('dangling depreciation_model_id: ' + a.xmlid);
}
for (const t of taxes) {
  if (t.taxGroupXmlid && !known.taxGroups.has(t.taxGroupXmlid))
    throw new Error('dangling tax_group_id: ' + t.xmlid + ' -> ' + t.taxGroupXmlid);
  for (const c of t.childrenTaxXmlids)
    if (!known.taxes.has(c)) throw new Error('dangling children_tax_ids: ' + t.xmlid + ' -> ' + c);
  for (const line of t.repartitionLines)
    if (line.accountXmlid && !known.accounts.has(line.accountXmlid))
      throw new Error('dangling repartition account_id: ' + t.xmlid + ' -> ' + line.accountXmlid);
}
if (accounts.filter((a) => a.parentXmlid === null).length !== 9) {
  throw new Error('expected 9 root accounts');
}

const bundle = {
  provenance: {
    module: 'l10n_co',
    template: 'co',
    odooCommit: ODOO_COMMIT,
    sources: [
      'data/template/account.account-co.csv',
      'data/template/account.tax.group-co.csv',
      'data/template/account.tax-co.csv',
      'data/template/account.depreciation.model-co.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  taxes,
  depreciationModels,
};

await Bun.write(outFile, JSON.stringify(bundle, null, 2) + '\n');
process.stdout.write('wrote ' + outFile + '\n' + JSON.stringify(counts, null, 2) + '\n');
