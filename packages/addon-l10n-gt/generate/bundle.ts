/**
 * One-off generator for the Guatemala (l10n_gt) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_gt template
 * sources and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-gt/generate/bundle.ts
 *
 * ODOO_OLD overrides the odoo-old checkout location (default: the sibling
 * directory ../odoo-old of this repository).
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_gt/data/template/account.account-gt.csv
 *   addons/l10n_gt/data/template/account.depreciation.model-gt.csv
 *   addons/l10n_gt/data/template/account.tax-gt.csv
 *   addons/l10n_gt/data/template/account.tax.group-gt.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one repartition_line_ids entry each. Empty values are skipped.
 *
 * l10n_gt has no tax report XML, no fiscal positions, no tax tags, no tax
 * children and no original_tax_ids: those counts are asserted to be zero.
 * addons/l10n_gt/data/res.city.csv is country master data the chart does not
 * reference, so it is not read (same rule as l10n_us counties/cities).
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_gt');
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

function translated(base: string, es: string): { en_US?: string; es?: string } {
  const out: { en_US?: string; es?: string } = {};
  if (base) out.en_US = base;
  if (es) out.es = es;
  return out;
}

function translatedOrNull(base: string, es: string): { en_US?: string; es?: string } | null {
  return base || es ? translated(base, es) : null;
}

function splitList(value: string, sep: string): readonly string[] {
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

const taxRows = await readCsv('data/template/account.tax-gt.csv');
const groupRows = await readCsv('data/template/account.tax.group-gt.csv');
const accountRows = await readCsv('data/template/account.account-gt.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-gt.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@es'] ?? ''),
    description: translatedOrNull(top['description'] ?? '', top['description@es'] ?? ''),
    invoiceLabel: translatedOrNull(top['invoice_label'] ?? '', top['invoice_label@es'] ?? ''),
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    priceIncludeOverride: top['price_include_override'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    // No include_base_amount column: Odoo's Boolean default applies.
    includeBaseAmount: false,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      // No factor_percent / use_in_tax_closing / tag_ids columns.
      factorPercent: line['factor_percent'] || '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@es'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'GT',
}));

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'],
  method: r['method'] ?? '',
  methodNumber: Number(r['method_number'] ?? '0'),
  methodPeriod: Number(r['method_period'] ?? '0'),
  methodProgressFactor: r['method_progress_factor'] || null,
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@es'] ?? ''),
  code: r['code'] ?? '',
  description: translatedOrNull(r['description'] ?? '', r['description@es'] ?? ''),
  accountType: r['account_type'] ?? '',
  taxXmlids: splitList(r['tax_ids'] ?? '', ','),
  reconcile: boolOf(r['reconcile'] ?? ''),
  depreciationModelXmlid: r['depreciation_model_id'] || null,
}));

const tagNames: string[] = [];
const tagSeen = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const name of line.tagNames) {
      if (!tagSeen.has(name)) {
        tagSeen.add(name);
        tagNames.push(name);
      }
    }
  }
}

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  depreciationModels: depreciationModels.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  accountTaxLinks: accounts.reduce((sum, a) => sum + a.taxXmlids.length, 0),
  accountDepreciationLinks: accounts.filter((a) => a.depreciationModelXmlid !== null).length,
};

// --- Self-verification: fail loudly on drift from the audited source counts ---
const expected: Record<keyof typeof counts, number> = {
  accountRows: 89,
  taxGroups: 3,
  depreciationModels: 5,
  taxes: 4,
  percentTaxes: 4,
  groupTaxes: 0,
  repartitionLines: 16,
  tagNames: 0,
  fiscalPositionLinks: 0,
  originalTaxLinks: 0,
  accountTaxLinks: 47,
  accountDepreciationLinks: 8,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Every reference in the chart data must resolve to a record of this bundle.
const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownDepreciationXmlids = new Set(depreciationModels.map((d) => d.xmlid));
if (knownTaxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');
if (knownGroupXmlids.size !== taxGroups.length) throw new Error('duplicate tax group xmlid');
if (new Set(accounts.map((a) => a.xmlid)).size !== accounts.length) {
  throw new Error('duplicate account xmlid');
}
if (knownDepreciationXmlids.size !== depreciationModels.length) {
  throw new Error('duplicate depreciation model xmlid');
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    throw new Error(`unexpected fiscal position link: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
}
for (const account of accounts) {
  for (const tax of account.taxXmlids) {
    if (!knownTaxXmlids.has(tax)) {
      throw new Error(`dangling tax_ids: ${account.xmlid} -> ${tax}`);
    }
  }
  if (
    account.depreciationModelXmlid &&
    !knownDepreciationXmlids.has(account.depreciationModelXmlid)
  ) {
    throw new Error(
      `dangling depreciation_model_id: ${account.xmlid} -> ${account.depreciationModelXmlid}`,
    );
  }
}

const bundle = {
  provenance: {
    module: 'l10n_gt',
    template: 'gt',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-gt.csv',
      'data/template/account.depreciation.model-gt.csv',
      'data/template/account.tax-gt.csv',
      'data/template/account.tax.group-gt.csv',
    ],
    reportXml: null,
  },
  counts,
  accounts,
  depreciationModels,
  taxGroups,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
