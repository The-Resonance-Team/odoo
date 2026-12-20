/**
 * One-off generator for the Thailand (l10n_th) chart data bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_th template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   L10N_TH_ODOO_ADDONS=/path/to/odoo-old/addons/l10n_th \
 *     bun run packages/addon-l10n-th/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee), addons/l10n_th/data/template/:
 *   account.tax-th.csv
 *   account.tax.group-th.csv
 *   account.fiscal.position-th.csv
 *   account.account-th.csv
 *   ../account_tax_report_data.xml (counts only; the report structure is
 *     hand-encoded in lib/tax-report.ts)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an empty
 * id continues the previous record; every '/'-path column appends one
 * x2many line. Empty values are skipped. The generator asserts every
 * expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const l10nDir = process.env.L10N_TH_ODOO_ADDONS ?? resolve(repoRoot, '../odoo-old/addons/l10n_th');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

interface TranslatedText {
  en_US?: string;
  th_TH?: string;
}

function translated(base: string, extra: string): TranslatedText {
  const text: TranslatedText = {};
  if (base) text.en_US = base;
  if (extra) text.th_TH = extra;
  return text;
}

function boolOf(value: string): boolean | null {
  if (value === 'True' || value === '1') return true;
  if (value === 'False' || value === '0') return false;
  return null;
}

function splitList(value: string, sep: string): readonly string[] {
  return value ? value.split(sep).filter((s) => s !== '') : [];
}

function countryCodeOf(xmlid: string): string | null {
  if (!xmlid) return null;
  const code = xmlid.split('.').pop() ?? '';
  return code === '' ? null : code.toUpperCase();
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

/** The continuation-row rule of _parse_csv: the first row of an x2many line opens a new record. */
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
    let openedPath = '';
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || !value) continue;
      const slash = key.indexOf('/');
      const pathStr = key.slice(0, slash);
      const fname = key.slice(slash + 1);
      if (pathStr !== openedPath) {
        openedPath = pathStr;
        rec.repartition.push({});
      }
      const line = rec.repartition[rec.repartition.length - 1];
      if (line) line[fname] = value;
    }
  }
  return res;
}

const taxRows = await readCsv('data/template/account.tax-th.csv');
const groupRows = await readCsv('data/template/account.tax.group-th.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-th.csv');
const accountRows = await readCsv('data/template/account.account-th.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@th_TH'] ?? ''),
    description: translated(top['description'] ?? '', top['description@th_TH'] ?? ''),
    invoiceLabel: translated(top['invoice_label'] ?? '', top['invoice_label@th_TH'] ?? ''),
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    isWithholdingTax: boolOf(top['is_withholding_tax'] ?? '') ?? false,
    taxScope: top['tax_scope'] || null,
    active: boolOf(top['active'] ?? ''),
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    isBaseAffected: boolOf(top['is_base_affected'] ?? ''),
    taxExigibility: top['tax_exigibility'] || null,
    priceIncludeOverride: top['price_include_override'] || null,
    cashBasisTransitionAccountXmlid: top['cash_basis_transition_account_id'] || null,
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    incomeTaxType: top['l10n_th_income_tax_type'] || null,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@th_TH'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'TH',
  sequence: Number(r['sequence'] ?? '0'),
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'] as string,
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', r['name@th_TH'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  code: r['code'] || null,
  name: translated(r['name'] ?? '', r['name@th_TH'] ?? ''),
  description: translated(r['description'] ?? '', r['description@th_TH'] ?? ''),
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
}));

const reportXml = await readText('data/account_tax_report_data.xml');
const reportCounts = {
  reports: (reportXml.match(/model="account\.report"/g) ?? []).length,
  columns: (reportXml.match(/model="account\.report\.column"/g) ?? []).length,
  lines: (reportXml.match(/model="account\.report\.line"/g) ?? []).length,
  expressions: (reportXml.match(/model="account\.report\.expression"/g) ?? []).length,
};

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: taxes.reduce(
    (sum, t) => sum + t.repartitionLines.reduce((n, l) => n + l.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  reportColumns: reportCounts.columns,
  reportLines: reportCounts.lines,
  reportExpressions: reportCounts.expressions,
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 145,
  taxGroups: 9,
  fiscalPositions: 5,
  taxes: 48,
  percentTaxes: 48,
  groupTaxes: 0,
  repartitionLines: 194,
  tagNames: 128,
  fiscalPositionLinks: 74,
  reportColumns: 1,
  reportLines: 16,
  reportExpressions: 18,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const knownTaxXmlids = new Set(taxXmlids);
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const orig of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(orig))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${orig}`);
  }
}
if (knownTaxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');

const bundle = {
  provenance: {
    module: 'l10n_th',
    template: 'th',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.tax-th.csv',
      'data/template/account.tax.group-th.csv',
      'data/template/account.fiscal.position-th.csv',
      'data/template/account.account-th.csv',
    ],
    reportXml: 'data/account_tax_report_data.xml (counted only; structure hand-encoded)',
  },
  counts,
  reportCounts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
