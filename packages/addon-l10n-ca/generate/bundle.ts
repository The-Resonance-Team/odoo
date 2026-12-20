/**
 * One-off generator for the Canada (l10n_ca) chart bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ca template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_L10N_CA_REF=/path/to/odoo-old/addons/l10n_ca \
 *     bun run packages/addon-l10n-ca/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ca/data/template/account.account-ca_2023.csv
 *   addons/l10n_ca/data/template/account.tax.group-ca_2023.csv
 *   addons/l10n_ca/data/template/account.fiscal.position-ca_2023.csv
 *   addons/l10n_ca/data/template/account.tax-ca_2023.csv
 *   addons/l10n_ca/data/template/account.depreciation.model-ca_2023.csv
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1346-1400). Empty values are
 * skipped. The CA account CSV has no code column: the template sets
 * code_digits '0' (models/template_ca.py:12-14), so account codes are empty.
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const l10nDir = process.env.ODOO_L10N_CA_REF ?? resolve(repoRoot, '../odoo-old/addons/l10n_ca');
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

const accountRows = await readCsv('data/template/account.account-ca_2023.csv');
const groupRows = await readCsv('data/template/account.tax.group-ca_2023.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-ca_2023.csv');
const taxRows = await readCsv('data/template/account.tax-ca_2023.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-ca_2023.csv');

if (accountRows.some((row) => 'code' in row)) {
  throw new Error('the CA account CSV gained a code column; code_digits is no longer 0');
}

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  parentXmlid: r['parent_id'] || null,
  active: boolOf(r['active'] ?? '') ?? true,
  name: translated(r['name'] ?? '', r['name@fr'] ?? ''),
  accountType: r['account_type'] ?? '',
  description:
    r['description'] || r['description@fr']
      ? translated(r['description'] ?? '', r['description@fr'] ?? '')
      : null,
  reconcile: boolOf(r['reconcile'] ?? '') ?? false,
  nonTrade: boolOf(r['non_trade'] ?? '') ?? false,
  depreciationModelXmlid: r['depreciation_model_id'] || null,
  assetDepreciationAccountXmlid: r['asset_depreciation_account_id'] || null,
  assetExpenseAccountXmlid: r['asset_expense_account_id'] || null,
}));

const taxGroups = groupRows.map((r) => {
  const countryCode = countryCodeOf(r['country_id'] ?? '');
  if (!countryCode) throw new Error(`tax group ${r['id']} has no country`);
  return {
    xmlid: r['id'] as string,
    name: translated(r['name'] ?? '', r['name@fr'] ?? ''),
    countryCode,
  };
});

const fiscalPositions = fpRows.map((r) => {
  const mappings: { sourceXmlid: string; destinationXmlid: string }[] = [];
  const source = r['account_ids/account_src_id'] ?? '';
  const destination = r['account_ids/account_dest_id'] ?? '';
  if (source || destination) mappings.push({ sourceXmlid: source, destinationXmlid: destination });
  return {
    xmlid: r['id'] as string,
    name: translated(r['name'] ?? '', r['name@fr'] ?? ''),
    autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
    countryCode: countryCodeOf(r['country_id'] ?? ''),
    stateXmlids: splitList(r['state_ids'] ?? '', ','),
    sequence: Number(r['sequence'] || '0'),
    accountMappings: mappings,
  };
});

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@fr'] ?? ''),
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@fr']
        ? translated(top['invoice_label'] ?? '', top['invoice_label@fr'] ?? '')
        : null,
    description:
      top['description'] || top['description@fr']
        ? translated(top['description'] ?? '', top['description@fr'] ?? '')
        : null,
    typeTaxUse: top['type_tax_use'] ?? '',
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    sequence: Number(top['sequence'] || '0'),
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    taxGroupXmlid: top['tax_group_id'] || null,
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'] as string,
  method: r['method'] ?? '',
  methodNumber: r['method_number'] ?? '',
  methodPeriod: r['method_period'] ?? '',
  methodProgressFactor: r['method_progress_factor'] ?? '',
}));

const counts = {
  accounts: accounts.length,
  activeAccounts: accounts.filter((row) => row.active).length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  groupTaxes: taxes.filter((tax) => tax.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  taxTagReferences: taxes.reduce(
    (sum, tax) => sum + tax.repartitionLines.reduce((n, line) => n + line.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
  childrenLinks: taxes.reduce((sum, tax) => sum + tax.childrenTaxXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
  depreciationModels: depreciationModels.length,
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 149,
  activeAccounts: 134,
  taxGroups: 8,
  fiscalPositions: 14,
  taxes: 32,
  percentTaxes: 23,
  groupTaxes: 9,
  repartitionLines: 92,
  taxTagReferences: 90,
  fiscalPositionLinks: 38,
  childrenLinks: 18,
  originalTaxLinks: 64,
  depreciationModels: 5,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const accountXmlids = new Set(accounts.map((row) => row.xmlid));
const groupXmlids = new Set(taxGroups.map((row) => row.xmlid));
const fpXmlids = new Set(fiscalPositions.map((row) => row.xmlid));
const taxXmlidSet = new Set(taxXmlids);
const depreciationXmlids = new Set(depreciationModels.map((row) => row.xmlid));
for (const account of accounts) {
  if (account.parentXmlid && !accountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
  if (account.depreciationModelXmlid && !depreciationXmlids.has(account.depreciationModelXmlid)) {
    throw new Error(
      `dangling depreciation_model_id: ${account.xmlid} -> ${account.depreciationModelXmlid}`,
    );
  }
  for (const ref of [account.assetDepreciationAccountXmlid, account.assetExpenseAccountXmlid]) {
    if (ref && !accountXmlids.has(ref))
      throw new Error(`dangling asset account: ${account.xmlid} -> ${ref}`);
  }
}
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!fpXmlids.has(fp)) throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const child of tax.childrenTaxXmlids) {
    if (!taxXmlidSet.has(child))
      throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!taxXmlidSet.has(original))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
if (taxXmlidSet.size !== taxes.length) throw new Error('duplicate tax xmlid');
for (const [label, rows] of [
  ['account', accounts],
  ['tax group', taxGroups],
  ['fiscal position', fiscalPositions],
  ['depreciation model', depreciationModels],
] as const) {
  const ids = new Set(rows.map((row) => row.xmlid));
  if (ids.size !== rows.length) throw new Error(`duplicate ${label} xmlid`);
}

const bundle = {
  provenance: {
    module: 'l10n_ca',
    template: 'ca_2023',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-ca_2023.csv',
      'data/template/account.tax.group-ca_2023.csv',
      'data/template/account.fiscal.position-ca_2023.csv',
      'data/template/account.tax-ca_2023.csv',
      'data/template/account.depreciation.model-ca_2023.csv',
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
