/**
 * One-off generator for the Pakistan (l10n_pk) chart bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_pk template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-pk/generate/bundle.ts
 *
 * Without ODOO_OLD_ROOT the generator expects the reference checkout next to
 * this repository (../odoo-old), like the other localization generators.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_pk/data/template/account.account-pk.csv
 *   addons/l10n_pk/data/template/account.depreciation.model-pk.csv
 *   addons/l10n_pk/data/template/account.tax.group-pk.csv
 *   addons/l10n_pk/data/template/account.tax-pk.csv
 *
 * l10n_pk ships no account.report/tax report XML in this pin: the manifest
 * data list is ir_actions_server, ir_config, res_country and the tax view, so
 * there is no report structure to carry.
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py): empty values are skipped, a
 * repeated id-less row continues the previous record, and each
 * "path/field" column starts or extends a sub-record (here repartition
 * lines). Odoo field defaults are applied where the CSV omits a column.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, numberOrNull, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_OLD_ROOT ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooRoot, 'addons/l10n_pk');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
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

const accountRows = await readCsv('data/template/account.account-pk.csv');
const groupRows = await readCsv('data/template/account.tax.group-pk.csv');
const taxRows = await readCsv('data/template/account.tax-pk.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-pk.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? ''),
  code: r['code'] || null,
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  active: boolOf(r['active'] ?? ''),
  parentXmlid: r['parent_id'] || null,
  depreciationModelXmlid: r['depreciation_model_id'] || null,
  description: r['description'] ? translated(r['description']) : null,
}));

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'] ?? '',
  method: r['method'] ?? '',
  methodNumber: Number(r['method_number'] ?? '0'),
  methodPeriod: Number(r['method_period'] ?? '0'),
  methodProgressFactor: numberOrNull(r['method_progress_factor'] ?? ''),
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'PK',
}));

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? ''),
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    amount: top['amount'] || null,
    // No amount_type column means Odoo's 'percent' default.
    amountType: top['amount_type'] || 'percent',
    formula: top['formula'] || null,
    description: top['description'] ? translated(top['description']) : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label']) : null,
    taxGroupXmlid: top['tax_group_id'] || null,
    isWithholdingTax: boolOf(top['is_withholding_tax'] ?? '') ?? false,
    isFurtherTax: boolOf(top['l10n_pk_is_further_tax'] ?? '') ?? false,
    priceIncludeOverride: top['price_include_override'] || null,
    isBaseAffected: boolOf(top['is_base_affected'] ?? ''),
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

const counts = {
  accountRows: accounts.length,
  accountGroups: accounts.filter((a) => a.xmlid.startsWith('l10n_pk_group_')).length,
  chartAccounts: accounts.filter(
    (a) => !a.xmlid.startsWith('l10n_pk_group_') && !a.xmlid.startsWith('account_journal_'),
  ).length,
  journalDefaultAccounts: accounts.filter((a) => a.xmlid.startsWith('account_journal_')).length,
  depreciationModels: depreciationModels.length,
  taxGroups: taxGroups.length,
  taxes: taxes.length,
  saleTaxes: taxes.filter((t) => t.typeTaxUse === 'sale').length,
  purchaseTaxes: taxes.filter((t) => t.typeTaxUse === 'purchase').length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  codeTaxes: taxes.filter((t) => t.amountType === 'code').length,
  withholdingTaxes: taxes.filter((t) => t.isWithholdingTax).length,
  furtherTaxes: taxes.filter((t) => t.isFurtherTax).length,
  priceIncludedTaxes: taxes.filter((t) => t.priceIncludeOverride !== null).length,
  scopedTaxes: taxes.filter((t) => t.taxScope !== null).length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  taxAccountLines: taxes.reduce(
    (n, t) => n + t.repartitionLines.filter((l) => l.accountXmlid !== null).length,
    0,
  ),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 199,
  accountGroups: 46,
  chartAccounts: 151,
  journalDefaultAccounts: 2,
  depreciationModels: 5,
  taxGroups: 4,
  taxes: 13,
  saleTaxes: 9,
  purchaseTaxes: 4,
  percentTaxes: 11,
  codeTaxes: 2,
  withholdingTaxes: 2,
  furtherTaxes: 1,
  priceIncludedTaxes: 2,
  scopedTaxes: 10,
  repartitionLines: 52,
  taxAccountLines: 26,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const accountXmlids = new Set(accounts.map((a) => a.xmlid));
if (accountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
const taxGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const depreciationXmlids = new Set(depreciationModels.map((d) => d.xmlid));
for (const account of accounts) {
  if (account.parentXmlid && !accountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling account parent: ${account.xmlid} -> ${account.parentXmlid}`);
  }
  if (account.depreciationModelXmlid && !depreciationXmlids.has(account.depreciationModelXmlid)) {
    throw new Error(
      `dangling depreciation model: ${account.xmlid} -> ${account.depreciationModelXmlid}`,
    );
  }
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !taxGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax group: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_pk',
    template: 'pk',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-pk.csv',
      'data/template/account.depreciation.model-pk.csv',
      'data/template/account.tax.group-pk.csv',
      'data/template/account.tax-pk.csv',
    ],
    taxReport: null,
  },
  counts,
  accounts,
  depreciationModels,
  taxGroups,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
