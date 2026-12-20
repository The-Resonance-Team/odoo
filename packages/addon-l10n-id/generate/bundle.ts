/**
 * One-off generator for the Indonesian (l10n_id) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_id template sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-id/generate/bundle.ts
 *
 * ODOO_OLD_ROOT defaults to a sibling `odoo-old` checkout of this repository.
 *
 * Provenance (odoo-old Odoo 20 @67611077d3ee):
 *   addons/l10n_id/data/template/account.account-id.csv
 *   addons/l10n_id/data/template/account.tax.group-id.csv
 *   addons/l10n_id/data/template/account.tax-id.csv
 *   addons/l10n_id/data/template/account.fiscal.position-id.csv
 *   addons/l10n_id/data/template/account.depreciation.model-id.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, `field/subfield` columns build x2many commands for the row of the
 * last non-empty id, and `field@lang` columns are translations. Odoo defaults
 * are resolved here where the bundle records a resolved value: account.tax
 * active=True, is_base_affected=True, amount_type='percent'; repartition
 * factor_percent=100; account.fiscal.position auto_apply=False.
 *
 * The generator asserts every expected count and cross-reference and fails
 * loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_OLD_ROOT ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooRoot, 'addons/l10n_id');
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

const accountRows = await readCsv('data/template/account.account-id.csv');
const groupRows = await readCsv('data/template/account.tax.group-id.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-id.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-id.csv');
const taxRows = await readCsv('data/template/account.tax-id.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  code: r['code'] ?? '',
  name: translated(r['name'] ?? '', r['name@id'] ?? ''),
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  depreciationModelXmlid: r['depreciation_model_id'] || null,
  taxXmlids: splitList(r['tax_ids'] ?? '', ','),
  description:
    r['description'] || r['description@id']
      ? translated(r['description'] ?? '', r['description@id'] ?? '')
      : null,
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', r['name@id'] ?? ''),
  countryXmlid: r['country_id'] || null,
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? '', ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  countryXmlid: r['country_id'] || null,
}));

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'] as string,
  method: r['method'] ?? '',
  methodNumber: Number(r['method_number'] ?? '0'),
  methodPeriod: Number(r['method_period'] ?? '0'),
  methodProgressFactor: r['method_progress_factor'] || null,
}));

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    active: boolOf(top['active'] ?? '') ?? true,
    description: top['description'] ? translated(top['description'], '') : null,
    isBaseAffected: boolOf(top['is_base_affected'] ?? '') ?? true,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label'], '') : null,
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    name: translated(top['name'] ?? '', ''),
    amountType: top['amount_type'] || 'percent',
    amount: top['amount'] ?? null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] || '100',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

// The tax CSV carries no l10n_id-specific columns beyond the base account.tax
// template fields (checked so a new column cannot be silently dropped).
for (const row of taxRows) {
  for (const key of Object.keys(row)) {
    if (key.startsWith('l10n_id_')) {
      throw new Error(`unexpected l10n_id_* column in the tax CSV: ${key}`);
    }
  }
}

const counts = {
  accounts: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  depreciationModels: depreciationModels.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  repartitionTaxAccountLinks: taxes.reduce(
    (sum, t) => sum + t.repartitionLines.filter((l) => l.accountXmlid !== null).length,
    0,
  ),
  accountTaxLinks: accounts.reduce((sum, a) => sum + a.taxXmlids.length, 0),
  accountDepreciationLinks: accounts.filter((a) => a.depreciationModelXmlid !== null).length,
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  childrenTaxLinks: taxes.reduce((sum, t) => sum + t.childrenTaxXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 200,
  taxGroups: 7,
  fiscalPositions: 3,
  depreciationModels: 6,
  taxes: 21,
  percentTaxes: 18,
  groupTaxes: 3,
  repartitionLines: 72,
  repartitionTaxAccountLinks: 36,
  accountTaxLinks: 17,
  accountDepreciationLinks: 16,
  fiscalPositionLinks: 19,
  childrenTaxLinks: 6,
  originalTaxLinks: 5,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Cross-references: every xmlid the data points at must exist in the bundle.
const knownTax = new Set(taxXmlids);
const knownGroup = new Set(taxGroups.map((g) => g.xmlid));
const knownFp = new Set(fiscalPositions.map((f) => f.xmlid));
const knownAccount = new Set(accounts.map((a) => a.xmlid));
const knownDepreciation = new Set(depreciationModels.map((d) => d.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroup.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFp.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const child of tax.childrenTaxXmlids) {
    if (!knownTax.has(child))
      throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTax.has(original))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccount.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const account of accounts) {
  for (const tax of account.taxXmlids) {
    if (!knownTax.has(tax)) throw new Error(`dangling account tax_ids: ${account.xmlid} -> ${tax}`);
  }
  if (account.depreciationModelXmlid && !knownDepreciation.has(account.depreciationModelXmlid)) {
    throw new Error(
      `dangling depreciation_model_id: ${account.xmlid} -> ${account.depreciationModelXmlid}`,
    );
  }
}
if (knownTax.size !== taxes.length) throw new Error('duplicate tax xmlid');

const bundle = {
  provenance: {
    module: 'l10n_id',
    template: 'id',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-id.csv',
      'data/template/account.tax.group-id.csv',
      'data/template/account.tax-id.csv',
      'data/template/account.fiscal.position-id.csv',
      'data/template/account.depreciation.model-id.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  depreciationModels,
  taxes,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
