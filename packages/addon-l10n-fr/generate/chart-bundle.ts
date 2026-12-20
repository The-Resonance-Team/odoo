/**
 * One-off generator for the French (l10n_fr_account) chart bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) template sources and emits
 * lib/chart-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-fr/generate/chart-bundle.ts
 *
 * Sources:
 *   addons/l10n_fr_account/data/template/account.account-fr.csv
 *   addons/l10n_fr_account/data/template/account.account-fr_comp.csv
 *   addons/l10n_fr_account/data/template/account.account-fr_asso.csv
 *   addons/l10n_fr_account/data/template/account.tax.group-fr.csv
 *   addons/l10n_fr_account/data/template/account.tax-fr.csv
 *   addons/l10n_fr_account/data/template/account.fiscal.position-fr.csv
 *   addons/l10n_fr_account/data/template/account.depreciation.model-fr_comp.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, repeated `repartition_line_ids/...` columns start a new repartition
 * line on each CSV row. The generated JSON is deployment data; the ORM loading
 * is out of scope. The generator asserts every expected count and fails loudly
 * on drift.
 */
import { resolve } from 'node:path';

import { boolOf, countryCodeOf, parseCsv, splitList, toObjects, translated } from './csv';

const generatorDir = import.meta.dir;
const odooOld = process.env.ODOO_OLD;
if (!odooOld) throw new Error('set ODOO_OLD to the pinned odoo-old checkout');
const l10nDir = resolve(odooOld, 'addons/l10n_fr_account');
const outFile = resolve(generatorDir, '../lib/chart-bundle.json');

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
          if (key === 'id' || !value || key.includes('/')) continue;
          rec.top[key] = value;
        }
      }
    }
    const rec = res.get(lastId);
    if (!rec) continue;
    let started = false;
    for (const [key, value] of Object.entries(row)) {
      if (!key.startsWith('repartition_line_ids/') || !value) continue;
      if (!started) {
        rec.repartition.push({});
        started = true;
      }
      rec.repartition[rec.repartition.length - 1]![key.slice('repartition_line_ids/'.length)] =
        value;
    }
  }
  return res;
}

const accountSources = [
  ['fr', 'data/template/account.account-fr.csv'],
  ['fr_comp', 'data/template/account.account-fr_comp.csv'],
  ['fr_asso', 'data/template/account.account-fr_asso.csv'],
] as const;

const accountCsvs = await Promise.all(accountSources.map(([, relPath]) => readCsv(relPath)));
const accounts = [];
for (const [index, [template]] of accountSources.entries()) {
  for (const r of accountCsvs[index] ?? []) {
    accounts.push({
      template,
      xmlid: r['id'],
      name: translated(r['name'] ?? '', r['name@fr'] ?? ''),
      code: r['code'] ?? '',
      accountType: r['account_type'] ?? '',
      reconcile: boolOf(r['reconcile'] ?? ''),
      nonTrade: boolOf(r['non_trade'] ?? ''),
      active: boolOf(r['active'] ?? '') ?? true,
      tagNames: splitList(r['tag_ids'] ?? '', ','),
      taxXmlids: splitList(r['tax_ids'] ?? '', ','),
      description: translated(r['description'] ?? '', r['description@fr'] ?? ''),
      depreciationModelXmlid: r['depreciation_model_id'] || null,
    });
  }
}

const taxGroups = (await readCsv('data/template/account.tax.group-fr.csv')).map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@fr'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'FR',
}));

const fiscalPositions = (await readCsv('data/template/account.fiscal.position-fr.csv')).map(
  (r) => ({
    xmlid: r['id'],
    sequence: Number(r['sequence'] ?? '0'),
    name: translated(r['name'] ?? '', r['name@fr'] ?? ''),
    autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
    vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
    active: boolOf(r['active'] ?? '') ?? true,
    countryCode: countryCodeOf(r['country_id'] ?? ''),
    countryGroupXmlid: r['country_group_id'] || null,
  }),
);

const taxRows = await readCsv('data/template/account.tax-fr.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);
const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', ''),
    description: translated(top['description'] ?? '', top['description@fr'] ?? ''),
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label'], '') : null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    sequence: Number(top['sequence'] ?? '0'),
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    taxGroupXmlid: top['tax_group_id'] || null,
    active: boolOf(top['active'] ?? '') ?? true,
    taxExigibility: top['tax_exigibility'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    ublCiiTaxCategoryCode: top['ubl_cii_tax_category_code'] || null,
    ublCiiTaxExemptionReasonCode: top['ubl_cii_tax_exemption_reason_code'] || null,
    repartitionLines: rec.repartition.map((line) => ({
      factorPercent: line['factor_percent'] ?? '100',
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      accountXmlid: line['account_id'] || null,
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
    })),
  };
});

const depreciationModels = (
  await readCsv('data/template/account.depreciation.model-fr_comp.csv')
).map((r) => ({
  xmlid: r['id'],
  method: r['method'] ?? '',
  methodNumber: Number(r['method_number'] ?? '0'),
  methodPeriod: Number(r['method_period'] ?? '0'),
  methodProgressFactor: r['method_progress_factor'] ?? '',
}));

const counts = {
  accounts: accounts.length,
  accountsFr: accounts.filter((a) => a.template === 'fr').length,
  accountsFrComp: accounts.filter((a) => a.template === 'fr_comp').length,
  accountsFrAsso: accounts.filter((a) => a.template === 'fr_asso').length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  taxTagNames: new Set(taxes.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames))).size,
  accountTagNames: new Set(accounts.flatMap((a) => a.tagNames)).size,
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  taxAlternatives: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  depreciationModels: depreciationModels.length,
};

const EXPECTED: Record<keyof typeof counts, number> = {
  accounts: 940,
  accountsFr: 235,
  accountsFrComp: 436,
  accountsFrAsso: 269,
  taxGroups: 6,
  fiscalPositions: 10,
  taxes: 48,
  percentTaxes: 48,
  groupTaxes: 0,
  repartitionLines: 226,
  taxTagNames: 37,
  accountTagNames: 3,
  fiscalPositionLinks: 101,
  taxAlternatives: 32,
  depreciationModels: 6,
};
for (const key of Object.keys(EXPECTED) as (keyof typeof counts)[]) {
  if (EXPECTED[key] >= 0 && counts[key] !== EXPECTED[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${EXPECTED[key]}`);
  }
}

const knownTax = new Set(taxXmlids);
const knownGroup = new Set(taxGroups.map((g) => g.xmlid));
const knownPosition = new Set(fiscalPositions.map((f) => f.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroup.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const position of tax.fiscalPositionXmlids) {
    if (!knownPosition.has(position)) {
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${position}`);
    }
  }
  for (const alternative of tax.originalTaxXmlids) {
    if (!knownTax.has(alternative)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${alternative}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_fr_account',
    odooCommit: '67611077d3ee',
    sources: [
      ...accountSources.map(([, path]) => path),
      'data/template/account.tax.group-fr.csv',
      'data/template/account.tax-fr.csv',
      'data/template/account.fiscal.position-fr.csv',
      'data/template/account.depreciation.model-fr_comp.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  depreciationModels,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
