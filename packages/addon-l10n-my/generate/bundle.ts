/**
 * One-off generator for the Malaysia (l10n_my) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_my template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-my/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_my/data/template/account.account-my.csv
 *   addons/l10n_my/data/template/account.tax-my.csv
 *   addons/l10n_my/data/template/account.tax.group-my.csv
 *   addons/l10n_my/data/template/account.fiscal.position-my.csv
 *   addons/l10n_my/data/template/account.depreciation.model-my.csv
 *   addons/l10n_my/data/account.account.tag.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one `repartition_line_ids` entry each. Empty values are skipped.
 * Tax tags split on TAX_TAG_DELIMITER '||' (chart_template.py:33).
 *
 * The generator asserts every expected count and fails loudly on drift.
 * Format the emitted JSON with `bun fmt` before committing it.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_my');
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

const taxRows = await readCsv('data/template/account.tax-my.csv');
const groupRows = await readCsv('data/template/account.tax.group-my.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-my.csv');
const accountRows = await readCsv('data/template/account.account-my.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-my.csv');
const tagRows = await readCsv('data/account.account.tag.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: top['name'] ?? '',
    description: top['description'] ?? null,
    invoiceLabel: top['invoice_label'] ?? null,
    // Exact CSV decimal text; group taxes carry none.
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] ?? null,
    active: boolOf(top['active'] ?? '') ?? true,
    sequence: Number(top['sequence'] ?? '1'),
    taxGroupXmlid: top['tax_group_id'] || null,
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    // Python code formula for amount_type=code (account_tax_python), else null.
    formula: top['formula'] || null,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: r['name'] ?? '',
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'MY',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  name: r['name'] ?? '',
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  code: r['code'] ?? '',
  name: r['name'] ?? '',
  accountType: r['account_type'] ?? '',
  description: r['description'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  active: boolOf(r['active'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  parentXmlid: r['parent_id'] || null,
  depreciationModelXmlid: r['depreciation_model_id'] || null,
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
}));

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'],
  method: r['method'] ?? '',
  methodNumber: Number(r['method_number'] ?? '0'),
  methodPeriod: Number(r['method_period'] ?? '0'),
  // Exact CSV decimal text; empty when the model has no progress factor.
  methodProgressFactor: r['method_progress_factor'] || null,
}));

const accountTags = tagRows.map((r) => ({
  xmlid: r['id'],
  name: r['name'] ?? '',
  applicability: r['applicability'] ?? '',
  countryCode: countryCodeOf(r['country_id/id'] ?? ''),
}));

// Distinct tax tag names across all repartition lines, in first-seen order.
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
  accountTags: accountTags.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  depreciationModels: depreciationModels.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  codeTaxes: taxes.filter((t) => t.amountType === 'code').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  alternativeLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
};

// Self-verification: audited counts from the pinned source files.
const expected: Record<keyof typeof counts, number> = {
  accountRows: 239,
  accountTags: 7,
  taxGroups: 10,
  fiscalPositions: 5,
  depreciationModels: 6,
  taxes: 35,
  percentTaxes: 32,
  codeTaxes: 3,
  groupTaxes: 0,
  repartitionLines: 140,
  tagNames: 38,
  alternativeLinks: 21,
  fiscalPositionLinks: 24,
};
let drift = false;
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    drift = true;
    process.stderr.write(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}\n`);
  }
}
if (drift) throw new Error('count drift: re-audit the pinned source before regenerating');

// Every tax reference must resolve to a known xmlid.
const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
for (const tax of taxes) {
  for (const alt of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(alt))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${alt}`);
  }
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_my',
    template: 'my',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-my.csv',
      'data/template/account.tax-my.csv',
      'data/template/account.tax.group-my.csv',
      'data/template/account.fiscal.position-my.csv',
      'data/template/account.depreciation.model-my.csv',
      'data/account.account.tag.csv',
    ],
  },
  counts,
  accounts,
  accountTags,
  taxGroups,
  fiscalPositions,
  depreciationModels,
  taxes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
