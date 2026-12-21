/**
 * One-off generator for the Egypt (l10n_eg) deployment data.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_eg template sources
 * and emits lib/bundle.json (chart data) and lib/report-bundle.json (tax
 * report structure). Nothing reads Odoo at runtime; regenerate only against
 * the pinned commit and re-verify every count.
 *
 *   bun generate/bundle.ts /path/to/odoo-old/addons/l10n_eg
 *
 * The source directory may also come from ODOO_L10N_EG_DIR; by default it is
 * the sibling checkout ../odoo-old/addons/l10n_eg of the repository root.
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1398): empty values are
 * skipped, '/' keys create one child command per CSV row, and Odoo field
 * defaults apply to absent columns. The tax report follows
 * odoo/tools/convert.py record loading (auto_sequence) and
 * account.report._compute_foldability.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { buildReportBundle } from './report';
import { boolOf, boolOr, countryCodeOf, intOr, splitList, translatedText } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const l10nDir =
  process.argv[2] ??
  process.env.ODOO_L10N_EG_DIR ??
  resolve(repoRoot, '../odoo-old/addons/l10n_eg');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await Bun.file(resolve(l10nDir, relPath)).text()));
}

function textOrNull(en: string, ar: string): { en_US?: string; ar_001?: string } | null {
  const text = translatedText(en, ar);
  return Object.keys(text).length > 0 ? text : null;
}

interface ParsedTax {
  top: Record<string, string>;
  repartition: Record<string, string>[];
}

function parseTaxCsv(rows: Record<string, string>[]): Map<string, ParsedTax> {
  const result = new Map<string, ParsedTax>();
  let lastId = '';
  for (const row of rows) {
    const id = row['id'] ?? '';
    if (id) {
      lastId = id;
      if (!result.has(id)) result.set(id, { top: {}, repartition: [] });
      const record = result.get(id);
      if (record) {
        for (const [key, value] of Object.entries(row)) {
          if (key === 'id' || value === '' || key.includes('/')) continue;
          record.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const record = result.get(lastId);
    if (!record) continue;
    let created = false;
    for (const [key, value] of Object.entries(row)) {
      if (!key.includes('/') || value === '') continue;
      const fieldName = key.slice(key.indexOf('/') + 1);
      if (!created) {
        record.repartition.push({});
        created = true;
      }
      const line = record.repartition[record.repartition.length - 1];
      if (line) line[fieldName] = value;
    }
  }
  return result;
}

const accountRows = await readCsv('data/template/account.account-eg.csv');
const groupRows = await readCsv('data/template/account.tax.group-eg.csv');
const positionRows = await readCsv('data/template/account.fiscal.position-eg.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-eg.csv');
const taxRows = await readCsv('data/template/account.tax-eg.csv');

const accounts = accountRows.map((row) => ({
  xmlid: row['id'] ?? '',
  parentXmlid: row['parent_id'] || null,
  name: translatedText(row['name'] ?? '', row['name@ar_001'] ?? ''),
  code: row['code'] ?? '',
  accountType: row['account_type'] ?? '',
  reconcile: boolOr(row['reconcile'] ?? '', false),
  nonTrade: boolOr(row['non_trade'] ?? '', false),
  description: textOrNull(row['description'] ?? '', row['description@ar_001'] ?? ''),
  depreciationModelXmlid: row['depreciation_model_id'] || null,
  active: boolOr(row['active'] ?? '', true),
}));

const taxGroups = groupRows.map((row) => ({
  xmlid: row['id'] ?? '',
  name: translatedText(row['name'] ?? '', row['name@ar_001'] ?? ''),
  countryCode: countryCodeOf(row['country_id'] ?? '') ?? '',
  precedingSubtotal: row['preceding_subtotal'] || null,
}));

const fiscalPositions = positionRows.map((row) => ({
  xmlid: row['id'] ?? '',
  name: translatedText(row['name'] ?? '', ''),
  sequence: intOr(row['sequence'] ?? '', 0),
  autoApply: boolOr(row['auto_apply'] ?? '', false),
  countryCode: countryCodeOf(row['country_id'] ?? ''),
}));

const depreciationModels = depreciationRows.map((row) => ({
  xmlid: row['id'] ?? '',
  method: row['method'] ?? '',
  methodNumber: intOr(row['method_number'] ?? '', 0),
  methodPeriod: intOr(row['method_period'] ?? '', 12),
  methodProgressFactor: row['method_progress_factor'] || null,
}));

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id'] as string);
const tagNames: string[] = [];
const taxes = taxXmlids.map((xmlid) => {
  const record = parsedTaxes.get(xmlid);
  if (!record) throw new Error('missing parsed tax ' + xmlid);
  const top = record.top;
  const repartitionLines = record.repartition.map((line) => {
    const tagNamesOfLine = splitList(line['tag_ids'] ?? '', ',');
    for (const tag of tagNamesOfLine) if (!tagNames.includes(tag)) tagNames.push(tag);
    return {
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] || '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: tagNamesOfLine,
      accountXmlid: line['account_id'] || null,
    };
  });
  return {
    xmlid,
    name: translatedText(top['name'] ?? '', ''),
    description: textOrNull(top['description'] ?? '', top['description@ar_001'] ?? ''),
    invoiceLabel: textOrNull(top['invoice_label'] ?? '', ''),
    active: boolOr(top['active'] ?? '', true),
    typeTaxUse: top['type_tax_use'] ?? '',
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    priceIncludeOverride: top['price_include_override'] || null,
    taxExigibility: top['tax_exigibility'] || null,
    isWithholdingTax: boolOr(top['is_withholding_tax'] ?? '', false),
    cashBasisTransitionAccountXmlid: top['cash_basis_transition_account_id'] || null,
    etaCode: top['l10n_eg_eta_code'] || null,
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    repartitionLines,
  };
});

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  depreciationModels: depreciationModels.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  divisionTaxes: taxes.filter((tax) => tax.amountType === 'division').length,
  repartitionLines: taxes.reduce((n, tax) => n + tax.repartitionLines.length, 0),
  tagNames: tagNames.length,
  fiscalPositionLinks: taxes.reduce((n, tax) => n + tax.fiscalPositionXmlids.length, 0),
  inactiveTaxes: taxes.filter((tax) => !tax.active).length,
  withholdingTaxes: taxes.filter((tax) => tax.isWithholdingTax).length,
};

const accountXmlids = new Set(accounts.map((account) => account.xmlid));
const groupXmlids = new Set(taxGroups.map((group) => group.xmlid));
const positionXmlids = new Set(fiscalPositions.map((position) => position.xmlid));
const depreciationXmlids = new Set(depreciationModels.map((model) => model.xmlid));
for (const account of accounts) {
  if (account.parentXmlid && !accountXmlids.has(account.parentXmlid)) {
    throw new Error('dangling account parent: ' + account.xmlid + ' -> ' + account.parentXmlid);
  }
  if (account.depreciationModelXmlid && !depreciationXmlids.has(account.depreciationModelXmlid)) {
    throw new Error('dangling depreciation model: ' + account.xmlid);
  }
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error('dangling tax group: ' + tax.xmlid + ' -> ' + tax.taxGroupXmlid);
  }
  for (const position of tax.fiscalPositionXmlids) {
    if (!positionXmlids.has(position)) {
      throw new Error('dangling fiscal position: ' + tax.xmlid + ' -> ' + position);
    }
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error('dangling repartition account: ' + tax.xmlid + ' -> ' + line.accountXmlid);
    }
  }
}

const bundle = {
  provenance: {
    addon: 'l10n_eg',
    odoo: 'Odoo 20',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-eg.csv',
      'data/template/account.tax.group-eg.csv',
      'data/template/account.fiscal.position-eg.csv',
      'data/template/account.depreciation.model-eg.csv',
      'data/template/account.tax-eg.csv',
    ],
  },
  counts,
  tagNames,
  accounts,
  taxGroups,
  fiscalPositions,
  depreciationModels,
  taxes,
};

await Bun.write(
  resolve(generatorDir, '../lib/bundle.json'),
  JSON.stringify(bundle, null, 2) + '\n',
);
const report = await buildReportBundle(l10nDir);
await Bun.write(
  resolve(generatorDir, '../lib/report-bundle.json'),
  JSON.stringify(report, null, 2) + '\n',
);
process.stdout.write(JSON.stringify({ counts, reportCounts: report.counts }, null, 2) + '\n');
