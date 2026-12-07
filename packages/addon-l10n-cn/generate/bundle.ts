/**
 * One-off generator for the China (l10n_cn) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_cn template
 * sources and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-cn/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_cn/data/template/account.tax-cn_common.csv
 *   addons/l10n_cn/data/template/account.tax.group-cn_common.csv
 *   addons/l10n_cn/data/template/account.fiscal.position-cn_common.csv
 *   addons/l10n_cn/data/template/account.account-cn_common.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one `repartition_line_ids` entry each (create_added is per row).
 * Empty values are skipped. Tax tags split on TAX_TAG_DELIMITER '||'
 * (:33, :1344); the data carries at most one tag per line.
 *
 * account_tax_report_data.xml is NOT parsed: it contains only
 * account.report/column/line/expression records (no account.account.tag),
 * so it contributes no tax tags. The 77 tags come from the tax CSV
 * repartition lines. This divergence is recorded in docs/diff/tax.md.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const l10nDir = resolve(repoRoot, '../odoo-old/addons/l10n_cn');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const file = Bun.file(resolve(l10nDir, relPath));
  const text = await file.text();
  return toObjects(parseCsv(text));
}

// --- Value mapping helpers ---
const TAX_TAG_DELIMITER = '||';

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function countryCodeOf(xmlid: string): string | null {
  // 'base.cn' -> 'CN' (ISO code as stored in res.country.code); empty -> null
  if (!xmlid) return null;
  const parts = xmlid.split('.');
  const code = parts[parts.length - 1] ?? '';
  return code === '' ? null : code.toUpperCase();
}

function translated(base: string, zh: string): { en_US?: string; zh_CN?: string } {
  const out: { en_US?: string; zh_CN?: string } = {};
  if (base) out.en_US = base;
  if (zh) out.zh_CN = zh;
  return out;
}

function splitList(value: string, sep: string): readonly string[] {
  if (!value) return [];
  return value.split(sep).filter((s) => s !== '');
}

// --- Parse account.tax-cn_common.csv with the _parse_csv algorithm ---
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

// --- Main ---
const taxRows = await readCsv('data/template/account.tax-cn_common.csv');
const groupRows = await readCsv('data/template/account.tax.group-cn_common.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-cn_common.csv');
const accountRows = await readCsv('data/template/account.account-cn_common.csv');

const parsedTaxes = parseTaxCsv(taxRows);

// Taxes in CSV order (id rows only).
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  const isGroup = top['amount_type'] === 'group';
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@zh_CN'] ?? ''),
    description:
      top['description'] || top['description@zh_CN']
        ? translated(top['description'] ?? '', top['description@zh_CN'] ?? '')
        : null,
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@zh_CN']
        ? translated(top['invoice_label'] ?? '', top['invoice_label@zh_CN'] ?? '')
        : null,
    // Group taxes carry no amount (Odoo default 0.0 applies); percent taxes
    // keep the exact CSV decimal text.
    amount: isGroup ? null : (top['amount'] ?? null),
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    // The CN CSV marks 14 "no invoice" taxes inactive; empty means the Odoo default true.
    active: boolOf(top['active'] ?? '') ?? true,
    taxGroupXmlid: top['tax_group_id'] || null,
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    // The tax CSV has no include_base_amount column: Odoo default false.
    includeBaseAmount: false,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@zh_CN'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'CN',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', r['name@zh_CN'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@zh_CN'] ?? ''),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  // The CN account CSV has no non_trade column.
  nonTrade: null,
  active: boolOf(r['active'] ?? ''),
  parentXmlid: r['parent_id'] || null,
  depreciationModelXmlid: r['depreciation_model_id'] || null,
}));

// Distinct tag names across all repartition lines, in first-seen order.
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

// --- Counts (asserted against the source files) ---
const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  filiationLinks: taxes.reduce((sum, t) => sum + t.childrenTaxXmlids.length, 0),
  alternativeLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
};

// Self-verification: fail loudly on drift from the audited source counts.
const expected: Record<keyof typeof counts, number> = {
  accountRows: 89,
  taxGroups: 7,
  fiscalPositions: 4,
  taxes: 62,
  percentTaxes: 59,
  groupTaxes: 3,
  repartitionLines: 242,
  tagNames: 77,
  filiationLinks: 6,
  alternativeLinks: 48,
  fiscalPositionLinks: 59,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Every original_tax_ids / children_tax_ids / tax_group_id / fiscal_position_ids
// reference must resolve to a known xmlid.
const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
for (const tax of taxes) {
  for (const child of tax.childrenTaxXmlids) {
    if (!knownTaxXmlids.has(child)) {
      throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
    }
  }
  for (const alt of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(alt)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${alt}`);
    }
  }
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_cn',
    template: 'cn_common',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.tax-cn_common.csv',
      'data/template/account.tax.group-cn_common.csv',
      'data/template/account.fiscal.position-cn_common.csv',
      'data/template/account.account-cn_common.csv',
    ],
    reportXml: 'data/account_tax_report_data.xml (not parsed: no account.account.tag records)',
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
