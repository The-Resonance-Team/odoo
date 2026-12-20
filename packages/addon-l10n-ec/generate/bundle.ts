/**
 * One-off generator for the Ecuador (l10n_ec) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ec sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-ec/generate/bundle.ts /path/to/odoo-old
 *
 * The path argument defaults to ../odoo-old next to the repository root.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ec/data/template/account.account-ec.csv
 *   addons/l10n_ec/data/template/account.tax-ec.csv
 *   addons/l10n_ec/data/template/account.tax.group-ec.csv
 *   addons/l10n_ec/data/template/account.fiscal.position-ec.csv
 *   addons/l10n_ec/data/template/account.depreciation.model-ec.csv
 *   addons/l10n_ec/data/l10n_latam.document.type.csv
 *   addons/l10n_ec/data/l10n_ec.sri.payment.csv
 *
 * After generating, format the JSON with the repository formatter
 * (`bun fmt packages/addon-l10n-ec/lib/bundle.json`) before committing it.
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, a row with an id starts a record, following rows with an empty id
 * continue its one2many (the tax repartition lines). Every expected count is
 * asserted so source drift fails loudly.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, numOf, splitList, translated } from './values';

const repoRoot = resolve(import.meta.dir, '../../..');
const odooRoot = process.argv[2] ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooRoot, 'addons/l10n_ec');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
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
          if (key === 'id' || !value || key.includes('/') || key.includes('@')) continue;
          rec.top[key] = value;
        }
      }
    }
    if (!lastId) continue;
    const rec = res.get(lastId);
    if (!rec) continue;
    let created = false;
    for (const [key, value] of Object.entries(row)) {
      if (!key.startsWith('repartition_line_ids/') || !value) continue;
      if (!created) {
        created = true;
        rec.repartition.push({});
      }
      const line = rec.repartition[rec.repartition.length - 1];
      if (line) line[key.slice('repartition_line_ids/'.length)] = value;
    }
  }
  return res;
}

const accountRows = await readCsv('data/template/account.account-ec.csv');
const taxRows = await readCsv('data/template/account.tax-ec.csv');
const groupRows = await readCsv('data/template/account.tax.group-ec.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-ec.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-ec.csv');
const documentTypeRows = await readCsv('data/l10n_latam.document.type.csv');
const sriPaymentRows = await readCsv('data/l10n_ec.sri.payment.csv');
const parsedTaxes = parseTaxCsv(taxRows);

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? '', [['es', r['name@es'] ?? '']]),
  description: translated(r['description'] ?? '', [['es_419', r['description@es_419'] ?? '']]),
  code: r['code'] || null,
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  active: boolOf(r['active'] ?? ''),
  parentXmlid: r['parent_id'] || null,
  taxXmlids: splitList(r['tax_ids'] ?? '', ','),
  depreciationModelXmlid: r['depreciation_model_id'] || null,
}));

const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);
const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', [['es', top['name@es'] ?? '']]),
    description: translated(top['description'] ?? '', [['es', top['description@es'] ?? '']]),
    invoiceLabel: translated(top['invoice_label'] ?? '', [['es', top['invoice_label@es'] ?? '']]),
    amount: top['amount'] || null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    sequence: numOf(top['sequence'] ?? ''),
    taxGroupXmlid: top['tax_group_id'] || null,
    codeBase: top['l10n_ec_code_base'] || null,
    codeApplied: top['l10n_ec_code_applied'] || null,
    codeAts: top['l10n_ec_code_ats'] || null,
    priceIncludeOverride: top['price_include_override'] || null,
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    active: boolOf(top['active'] ?? '') ?? true,
    includeBaseAmount: false, // no include_base_amount column in the template CSV
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] || '100',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? '', [['es', r['name@es'] ?? '']]),
  type: r['l10n_ec_type'] || null,
  sequence: numOf(r['sequence'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'] ?? '',
  sequence: numOf(r['sequence'] ?? ''),
  name: translated(r['name'] ?? '', [['es', r['name@es'] ?? '']]),
  autoApply: boolOf(r['auto_apply'] ?? ''),
  vatRequired: boolOf(r['vat_required'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'] ?? '',
  method: r['method'] ?? '',
  methodNumber: numOf(r['method_number'] ?? ''),
  methodPeriod: numOf(r['method_period'] ?? ''),
  methodProgressFactor: r['method_progress_factor'] || null,
}));

const documentTypes = documentTypeRows.map((r) => ({
  xmlid: r['id'] ?? '',
  sequence: numOf(r['sequence'] ?? ''),
  code: r['code'] ?? '',
  name: translated(r['name'] ?? '', [['es_419', r['name@es_419'] ?? '']]),
  reportName: translated(r['report_name'] ?? '', [['es_419', r['report_name@es_419'] ?? '']]),
  internalType: r['internal_type'] ?? '',
  docCodePrefix: r['doc_code_prefix'] ?? '',
  countryCode: countryCodeOf(r['country_id/id'] ?? ''),
  active: boolOf(r['active'] ?? '') ?? true,
  checkFormat: boolOf(r['l10n_ec_check_format'] ?? '') ?? false,
}));

const sriPayments = sriPaymentRows.map((r) => ({
  xmlid: r['id'] ?? '',
  sequence: numOf(r['sequence'] ?? ''),
  code: r['code'] ?? '',
  name: r['name'] ?? '',
  active: boolOf(r['active'] ?? '') ?? true,
}));

const tagNames = [
  ...new Set(taxes.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames))),
].sort();
const counts = {
  accounts: accounts.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  depreciationModels: depreciationModels.length,
  documentTypes: documentTypes.length,
  sriPayments: sriPayments.length,
  taxTagNames: tagNames.length,
  accountTaxLinks: accounts.reduce((n, a) => n + a.taxXmlids.length, 0),
  taxFiscalPositionLinks: taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
};

// Counts read from the pinned sources: 614 account rows (615 lines with the
// header), 182 taxes (183 id lines with the header), 728 repartition rows (729
// lines with the header), 17 tax groups (18 lines), 2 fiscal positions (3),
// 7 depreciation models (8), 37 document types (38), 8 SRI payment methods (9).
const expected: Record<keyof typeof counts, number> = {
  accounts: 614,
  taxes: 182,
  percentTaxes: 180,
  groupTaxes: 0,
  repartitionLines: 728,
  taxGroups: 17,
  fiscalPositions: 2,
  depreciationModels: 7,
  documentTypes: 37,
  sriPayments: 8,
  taxTagNames: 122,
  accountTaxLinks: 130,
  taxFiscalPositionLinks: 78,
};
process.stdout.write(`${JSON.stringify(counts, null, 2)}\n`);
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_ec',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-ec.csv',
      'data/template/account.tax-ec.csv',
      'data/template/account.tax.group-ec.csv',
      'data/template/account.fiscal.position-ec.csv',
      'data/template/account.depreciation.model-ec.csv',
      'data/l10n_latam.document.type.csv',
      'data/l10n_ec.sri.payment.csv',
    ],
  },
  counts,
  accounts,
  taxes,
  taxGroups,
  fiscalPositions,
  depreciationModels,
  documentTypes,
  sriPayments,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n`);
