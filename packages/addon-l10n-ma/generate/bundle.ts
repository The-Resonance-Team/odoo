/**
 * One-off generator for the Morocco (l10n_ma) chart/tax deployment bundle.
 *
 * Reads the pinned Odoo 20 l10n_ma template sources and emits lib/bundle.json.
 * Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ma/generate/bundle.ts
 *
 * ODOO_OLD defaults to ../odoo-old next to the repository root.
 *
 * Provenance (odoo-old @ 67611077d3ee):
 *   addons/l10n_ma/data/template/account.account-ma.csv (634 accounts)
 *   addons/l10n_ma/data/template/account.tax-ma.csv (77 taxes)
 *   addons/l10n_ma/data/template/account.tax.group-ma.csv (5 groups)
 *   addons/l10n_ma/data/template/account.fiscal.position-ma.csv (2 positions, 6 mappings)
 *   addons/l10n_ma/data/template/account.depreciation.model-ma.csv (4 models)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; a row without one continues the last record, and each row
 * contributes at most one one2many entry. Empty values are skipped; tag_ids
 * split on TAX_TAG_DELIMITER '||' (chart_template.py:33, :1344).
 *
 * Every reference is checked against the bundle itself and every count is
 * pinned, so drift fails loudly. account_tax_report_data.xml is not parsed
 * here; the chart CSVs carry no account.account.tag records.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import {
  boolOf,
  countryCodeOf,
  parseTaxCsv,
  splitList,
  translated,
  type TranslatedText,
} from './values';

const repoRoot = resolve(import.meta.dir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_ma');
const outFile = resolve(import.meta.dir, '../lib/bundle.json');

const TAX_TAG_DELIMITER = '||';

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

const accountRows = await readCsv('data/template/account.account-ma.csv');
const taxRows = await readCsv('data/template/account.tax-ma.csv');
const groupRows = await readCsv('data/template/account.tax.group-ma.csv');
const positionRows = await readCsv('data/template/account.fiscal.position-ma.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-ma.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id']);

const accounts = accountRows.map((row) => ({
  xmlid: row['id'] ?? '',
  code: row['code'] ?? '',
  name: translated(row['name'] ?? '', row['name@fr'] ?? '', row['name@ar'] ?? ''),
  accountType: row['account_type'] ?? '',
  reconcile: boolOf(row['reconcile'] ?? ''),
  nonTrade: boolOf(row['non_trade'] ?? ''),
  depreciationModelXmlid: row['depreciation_model_id'] || null,
  taxXmlids: splitList(row['tax_ids'] ?? '', ','),
  description: row['description']
    ? translated(row['description'], row['description@fr'] ?? '', row['description@ar'] ?? '')
    : null,
}));

const taxGroups = groupRows.map((row) => ({
  xmlid: row['id'] ?? '',
  name: translated(row['name'] ?? '', row['name@fr'] ?? '', ''),
  countryCode: countryCodeOf(row['country_id'] ?? ''),
}));

const fiscalPositions: {
  xmlid: string;
  sequence: number;
  name: TranslatedText;
  autoApply: boolean;
  vatRequired: boolean;
  countryCode: string | null;
  accountMappings: { sourceXmlid: string; destinationXmlid: string }[];
}[] = [];
for (const row of positionRows) {
  if (row['id']) {
    fiscalPositions.push({
      xmlid: row['id'],
      sequence: Number(row['sequence'] ?? '0'),
      name: translated(row['name'] ?? '', row['name@fr'] ?? '', ''),
      autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
      vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
      countryCode: countryCodeOf(row['country_id'] ?? ''),
      accountMappings: [],
    });
    continue;
  }
  if (row['account_ids/account_src_id']) {
    fiscalPositions.at(-1)?.accountMappings.push({
      sourceXmlid: row['account_ids/account_src_id'],
      destinationXmlid: row['account_ids/account_dest_id'] ?? '',
    });
  }
}

const depreciationModels = depreciationRows.map((row) => ({
  xmlid: row['id'] ?? '',
  method: row['method'] ?? '',
  methodNumber: Number(row['method_number'] ?? '0'),
  methodPeriod: Number(row['method_period'] ?? '0'),
  methodProgressFactor: row['method_progress_factor'] || null,
}));

const taxes = taxXmlids.map((xmlid) => {
  const record = parsedTaxes.get(xmlid);
  if (!record) throw new Error(`internal: missing parsed tax ${xmlid}`);
  const top = record.top;
  return {
    xmlid,
    sequence: Number(top['sequence'] ?? '0'),
    name: translated(top['name'] ?? '', top['name@fr'] ?? '', ''),
    description: translated(top['description'] ?? '', top['description@fr'] ?? '', ''),
    invoiceLabel: translated(top['invoice_label'] ?? '', top['invoice_label@fr'] ?? '', ''),
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    active: boolOf(top['active'] ?? '') ?? true,
    taxExigibility: top['tax_exigibility'] || null,
    cashBasisTransitionAccountXmlid: top['cash_basis_transition_account_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: record.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
      factorPercent: line['factor_percent'] || null,
    })),
  };
});

const tagNames: string[] = [];
const seenTags = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const tag of line.tagNames) {
      if (seenTags.has(tag)) continue;
      seenTags.add(tag);
      tagNames.push(tag);
    }
  }
}

const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionAccountMappings: fiscalPositions.reduce(
    (sum, fp) => sum + fp.accountMappings.length,
    0,
  ),
  depreciationModels: depreciationModels.length,
  taxes: taxes.length,
  repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  tagNames: tagNames.length,
  taxGroupLinks: taxes.filter((tax) => tax.taxGroupXmlid !== null).length,
  fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 634,
  taxGroups: 5,
  fiscalPositions: 2,
  fiscalPositionAccountMappings: 6,
  depreciationModels: 4,
  taxes: 77,
  repartitionLines: 318,
  tagNames: 120,
  taxGroupLinks: 77,
  fiscalPositionLinks: 77,
  originalTaxLinks: 49,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const accountIds = new Set(accounts.map((row) => row.xmlid));
const taxIds = new Set(taxes.map((row) => row.xmlid));
const groupIds = new Set(taxGroups.map((row) => row.xmlid));
const positionIds = new Set(fiscalPositions.map((row) => row.xmlid));
const depreciationIds = new Set(depreciationModels.map((row) => row.xmlid));

function checkRef(kind: string, ref: string, known: ReadonlySet<string>): void {
  if (!known.has(ref)) throw new Error(`dangling ${kind}: ${ref}`);
}

for (const account of accounts) {
  for (const tax of account.taxXmlids) checkRef(`account tax_ids ${account.xmlid}`, tax, taxIds);
  if (account.depreciationModelXmlid) {
    checkRef(
      `depreciation_model_id ${account.xmlid}`,
      account.depreciationModelXmlid,
      depreciationIds,
    );
  }
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid) checkRef(`tax_group_id ${tax.xmlid}`, tax.taxGroupXmlid, groupIds);
  for (const fp of tax.fiscalPositionXmlids)
    checkRef(`fiscal_position_ids ${tax.xmlid}`, fp, positionIds);
  for (const original of tax.originalTaxXmlids)
    checkRef(`original_tax_ids ${tax.xmlid}`, original, taxIds);
  if (tax.cashBasisTransitionAccountXmlid) {
    checkRef(
      `cash_basis_transition_account_id ${tax.xmlid}`,
      tax.cashBasisTransitionAccountXmlid,
      accountIds,
    );
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid)
      checkRef(`repartition account ${tax.xmlid}`, line.accountXmlid, accountIds);
  }
}
for (const position of fiscalPositions) {
  for (const mapping of position.accountMappings) {
    checkRef(`fiscal position source ${position.xmlid}`, mapping.sourceXmlid, accountIds);
    checkRef(`fiscal position destination ${position.xmlid}`, mapping.destinationXmlid, accountIds);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_ma',
    template: 'ma',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-ma.csv',
      'data/template/account.tax-ma.csv',
      'data/template/account.tax.group-ma.csv',
      'data/template/account.fiscal.position-ma.csv',
      'data/template/account.depreciation.model-ma.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  depreciationModels,
  taxes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
