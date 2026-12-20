/**
 * One-off generator for the Colombia (l10n_co) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_co template
 * sources and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-co/generate/bundle.ts
 *
 * ODOO_OLD overrides the pinned checkout root (default: ../odoo-old next to
 * this repository).
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_co/data/template/account.account-co.csv (801 rows)
 *   addons/l10n_co/data/template/account.tax-co.csv (71 taxes)
 *   addons/l10n_co/data/template/account.tax.group-co.csv (45 groups)
 *   addons/l10n_co/data/template/account.depreciation.model-co.csv (5 models)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one `repartition_line_ids` entry each (create_added is per row).
 * Empty values are skipped, so an absent value means the Odoo model default:
 * account.tax amount 0.0, amount_type 'percent', active True, repartition
 * factor_percent 100; account.account reconcile False, active True.
 * Boolean/int/float cells go through ast.literal_eval, char cells are
 * stripped; the bundle keeps the exact CSV text for numbers.
 *
 * `name@es` is generic Spanish (_get_field_translation, chart_template.py:
 * 1522-1543); the module ships es_419, so the bundle stores it as es_419.
 * There is no tag_ids column: no tax tag is carried. fiscal_position_ids and
 * original_tax_ids are empty on every row. The tax report XML of this addon
 * contains only a menuitem, so there is no report structure to parse.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD
  ? resolve(process.env.ODOO_OLD)
  : resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_co');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await Bun.file(resolve(l10nDir, relPath)).text()));
}

// --- Value mapping helpers (mirror _parse_csv evaluate + csv semantics) ---

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function countryCodeOf(xmlid: string): string | null {
  // 'base.co' -> 'CO' (ISO code as stored in res.country.code)
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

interface TranslatedText {
  en_US?: string;
  es_419?: string;
}

function translated(base: string, spanish: string): TranslatedText {
  const text: TranslatedText = {};
  if (base) text.en_US = base;
  if (spanish) text.es_419 = spanish;
  return text;
}

function optionalTranslated(base: string, spanish: string): TranslatedText | null {
  const text = translated(base, spanish);
  return Object.keys(text).length > 0 ? text : null;
}

function splitList(value: string, sep: string): string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const res = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    if (row['id']) {
      lastId = row['id'];
      if (!res.has(lastId)) res.set(lastId, { top: {}, repartition: [] });
      const rec = res.get(lastId) as ParsedTax;
      for (const [key, value] of Object.entries(row)) {
        if (key === 'id' || !value || key.includes('/')) continue;
        rec.top[key] = value;
      }
    }
    if (!lastId) continue;
    const rec = res.get(lastId) as ParsedTax;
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
      const line = rec.repartition[rec.repartition.length - 1] as Record<string, string>;
      line[fname] = value;
    }
  }
  return res;
}

const accountRows = await readCsv('data/template/account.account-co.csv');
const taxRows = await readCsv('data/template/account.tax-co.csv');
const groupRows = await readCsv('data/template/account.tax.group-co.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-co.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@es'] ?? ''),
  description: optionalTranslated(r['description'] ?? '', r['description@es'] ?? ''),
  code: (r['code'] ?? '').trim(),
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  active: boolOf(r['active'] ?? '') ?? true,
  parentXmlid: r['parent_id'] || null,
  taxXmlids: splitList(r['tax_ids'] ?? '', ','),
  depreciationModelXmlid: r['depreciation_model_id'] || null,
}));

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid) as ParsedTax;
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@es'] ?? ''),
    description: optionalTranslated(top['description'] ?? '', top['description@es'] ?? ''),
    invoiceLabel: optionalTranslated(top['invoice_label'] ?? '', ''),
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    sequence: top['sequence'] ?? null,
    active: boolOf(top['active'] ?? '') ?? true,
    priceIncludeOverride: top['price_include_override'] || null,
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? null,
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => {
  const countryCode = countryCodeOf(r['country_id'] ?? '');
  if (!countryCode) throw new Error(`tax group ${r['id']} has no country_id`);
  return {
    xmlid: r['id'] as string,
    name: translated(r['name'] ?? '', r['name@es'] ?? ''),
    countryCode,
  };
});

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'] as string,
  method: r['method'] ?? '',
  methodNumber: r['method_number'] ?? '',
  methodPeriod: r['method_period'] ?? '',
  methodProgressFactor: r['method_progress_factor'] || null,
}));

const counts = {
  accountRows: accounts.length,
  accountRoots: accounts.filter((a) => a.parentXmlid === null).length,
  accountParentLinks: accounts.filter((a) => a.parentXmlid !== null).length,
  accountTaxLinks: accounts.reduce((n, a) => n + a.taxXmlids.length, 0),
  accountDepreciationLinks: accounts.filter((a) => a.depreciationModelXmlid !== null).length,
  accountInactive: accounts.filter((a) => !a.active).length,
  taxGroups: taxGroups.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  taxChildrenLinks: taxes.reduce((n, t) => n + t.childrenTaxXmlids.length, 0),
  taxInactive: taxes.filter((t) => !t.active).length,
  depreciationModels: depreciationModels.length,
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 801,
  accountRoots: 9,
  accountParentLinks: 792,
  accountTaxLinks: 54,
  accountDepreciationLinks: 8,
  accountInactive: 390,
  taxGroups: 45,
  taxes: 71,
  percentTaxes: 65,
  groupTaxes: 6,
  repartitionLines: 262,
  taxChildrenLinks: 12,
  taxInactive: 7,
  depreciationModels: 5,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Fail closed on dangling references: every xmlid target must exist.
const accountXmlids = new Set(accounts.map((a) => a.xmlid));
const knownTaxes = new Set(taxes.map((t) => t.xmlid));
const knownGroups = new Set(taxGroups.map((g) => g.xmlid));
const knownDepreciation = new Set(depreciationModels.map((d) => d.xmlid));
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
if (knownTaxes.size !== taxes.length) throw new Error('duplicate tax xmlid');
for (const account of accounts) {
  if (account.parentXmlid && !accountXmlids.has(account.parentXmlid))
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  for (const tax of account.taxXmlids)
    if (!knownTaxes.has(tax)) throw new Error(`dangling tax_ids: ${account.xmlid} -> ${tax}`);
  if (account.depreciationModelXmlid && !knownDepreciation.has(account.depreciationModelXmlid))
    throw new Error(
      `dangling depreciation_model_id: ${account.xmlid} -> ${account.depreciationModelXmlid}`,
    );
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroups.has(tax.taxGroupXmlid))
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  for (const child of tax.childrenTaxXmlids)
    if (!knownTaxes.has(child))
      throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
  for (const line of tax.repartitionLines)
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid))
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
}

const bundle = {
  provenance: {
    module: 'l10n_co',
    template: 'co',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-co.csv',
      'data/template/account.tax-co.csv',
      'data/template/account.tax.group-co.csv',
      'data/template/account.depreciation.model-co.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  taxes,
  depreciationModels,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
