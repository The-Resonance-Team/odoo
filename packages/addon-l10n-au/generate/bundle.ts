/**
 * One-off generator for the Australia (l10n_au) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_au sources and emits
 * lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_DIR=/path/to/odoo-old bun run packages/addon-l10n-au/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_au/data/template/account.account-au.csv
 *   addons/l10n_au/data/template/account.tax-au.csv
 *   addons/l10n_au/data/template/account.tax.group-au.csv
 *   addons/l10n_au/data/template/account.fiscal.position-au.csv
 *   addons/l10n_au/data/template/account.depreciation.model-au.csv
 *   addons/l10n_au/data/account.account.tag.csv
 *   addons/l10n_au/data/account_tax_template_data.xml (the two tax tags)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py): a row with an `id` starts a
 * record; following rows without an `id` are continuations, each slash path
 * appending one repartition_line_ids entry. Empty values are skipped. Tax
 * tags split on TAX_TAG_DELIMITER '||'.
 *
 * References to this module's own records are stored bare
 * (l10n_au.account_tag_dgst -> account_tag_dgst); references into other
 * modules keep their full xmlid. The BAS report XMLs are parsed by
 * generate/report.ts, not here.
 *
 * After generating, run `bun fmt packages/addon-l10n-au`.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { bareRef, boolOf, countryCodeOf, parseTaxCsv, splitList, translated } from './values';
import { parseXml } from './xml';
import { field } from './record';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_au');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const text = await Bun.file(resolve(l10nDir, relPath)).text();
  return toObjects(parseCsv(text));
}

const TAX_TAG_DELIMITER = '||';

const taxRows = await readCsv('data/template/account.tax-au.csv');
const groupRows = await readCsv('data/template/account.tax.group-au.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-au.csv');
const accountRows = await readCsv('data/template/account.account-au.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-au.csv');
const tagRows = await readCsv('data/account.account.tag.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((row) => row['id']).map((row) => row['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const record = parsedTaxes.get(xmlid);
  if (!record) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = record.top;
  return {
    xmlid,
    name: translated(top['name'] ?? ''),
    description: top['description'] ? translated(top['description']) : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label']) : null,
    amount: top['amount'] || null,
    amountType: top['amount_type'] || 'percent',
    priceIncludeOverride: top['price_include_override'] || null,
    typeTaxUse: top['type_tax_use'] ?? '',
    taxScope: top['tax_scope'] || null,
    taxGroupXmlid: top['tax_group_id'] || null,
    sequence: top['sequence'] ? Number(top['sequence']) : null,
    active: boolOf(top['active'] ?? '') ?? true,
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    repartitionLines: record.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((row) => ({
  xmlid: row['id'] as string,
  name: translated(row['name'] ?? ''),
  countryCode: countryCodeOf(row['country_id'] ?? ''),
}));

const fiscalPositions = fpRows.map((row) => ({
  xmlid: row['id'] as string,
  sequence: Number(row['sequence'] ?? '0'),
  name: translated(row['name'] ?? ''),
  autoApply: boolOf(row['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(row['vat_required'] ?? '') ?? false,
  active: boolOf(row['active'] ?? '') ?? true,
  countryCode: countryCodeOf(row['country_id'] ?? ''),
  countryGroupXmlid: row['country_group_id'] || null,
}));

const accounts = accountRows.map((row) => ({
  xmlid: row['id'] as string,
  code: row['code'] ?? '',
  name: translated(row['name'] ?? ''),
  accountType: row['account_type'] ?? '',
  reconcile: boolOf(row['reconcile'] ?? ''),
  nonTrade: boolOf(row['non_trade'] ?? ''),
  tagXmlids: splitList(row['tag_ids'] ?? '', ',').map(bareRef),
  taxXmlids: splitList(row['tax_ids'] ?? '', ','),
  depreciationModelXmlid: row['depreciation_model_id'] || null,
}));

const depreciationModels = depreciationRows.map((row) => ({
  xmlid: row['id'] as string,
  method: row['method'] ?? '',
  methodNumber: row['method_number'] ? Number(row['method_number']) : null,
  methodPeriod: row['method_period'] ? Number(row['method_period']) : null,
  methodProgressFactor: row['method_progress_factor'] || null,
}));

const accountTags = tagRows.map((row) => ({
  xmlid: row['id'] as string,
  name: translated(row['name'] ?? ''),
  applicability: row['applicability'] ?? '',
  countryCode: countryCodeOf(row['country_id/id'] ?? ''),
}));

const tagXml = parseXml(
  await Bun.file(resolve(l10nDir, 'data/account_tax_template_data.xml')).text(),
);
const odooRoot = tagXml.children.find((child) => child.tag === 'odoo');
if (!odooRoot) throw new Error('no <odoo> root in account_tax_template_data.xml');
for (const node of odooRoot.children) {
  if (node.tag !== 'record' || node.attrs.model !== 'account.account.tag') continue;
  accountTags.push({
    xmlid: node.attrs.id ?? '',
    name: translated(field(node, 'name')?.text ?? ''),
    applicability: field(node, 'applicability')?.text ?? '',
    countryCode: countryCodeOf(field(node, 'country_id')?.attrs.ref ?? ''),
  });
}

const taxTagNames: string[] = [];
const seenTagNames = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const name of line.tagNames) {
      if (!seenTagNames.has(name)) {
        seenTagNames.add(name);
        taxTagNames.push(name);
      }
    }
  }
}

const counts = {
  accountRows: accounts.length,
  accountTags: accountTags.length,
  accountTagLinks: accounts.reduce((sum, account) => sum + account.tagXmlids.length, 0),
  accountTaxLinks: accounts.reduce((sum, account) => sum + account.taxXmlids.length, 0),
  depreciationModels: depreciationModels.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  saleTaxes: taxes.filter((tax) => tax.typeTaxUse === 'sale').length,
  purchaseTaxes: taxes.filter((tax) => tax.typeTaxUse === 'purchase').length,
  noneTaxes: taxes.filter((tax) => tax.typeTaxUse === 'none').length,
  percentTaxes: taxes.filter((tax) => tax.amountType === 'percent').length,
  divisionTaxes: taxes.filter((tax) => tax.amountType === 'division').length,
  groupTaxes: taxes.filter((tax) => tax.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, tax) => sum + tax.repartitionLines.length, 0),
  taxTagNames: taxTagNames.length,
  taxAlternativeLinks: taxes.reduce((sum, tax) => sum + tax.originalTaxXmlids.length, 0),
  taxChildrenLinks: taxes.reduce((sum, tax) => sum + tax.childrenTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, tax) => sum + tax.fiscalPositionXmlids.length, 0),
};

// Fail closed on drift: re-check every count when the generator is re-run.
const expected: Record<keyof typeof counts, number> = {
  accountRows: 124,
  accountTags: 3,
  accountTagLinks: 1,
  accountTaxLinks: 44,
  depreciationModels: 6,
  taxGroups: 4,
  fiscalPositions: 4,
  taxes: 38,
  saleTaxes: 11,
  purchaseTaxes: 26,
  noneTaxes: 1,
  percentTaxes: 22,
  divisionTaxes: 8,
  groupTaxes: 8,
  repartitionLines: 122,
  taxTagNames: 27,
  taxAlternativeLinks: 17,
  taxChildrenLinks: 16,
  fiscalPositionLinks: 38,
};
const drift = (Object.keys(expected) as (keyof typeof counts)[])
  .filter((key) => counts[key] !== expected[key])
  .map((key) => `${key} = ${counts[key]}, expected ${expected[key]}`);
if (drift.length > 0) throw new Error(`count drift:\n${drift.join('\n')}`);

const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((group) => group.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((fp) => fp.xmlid));
const knownAccountXmlids = new Set(accounts.map((account) => account.xmlid));
const knownAccountTagXmlids = new Set(accountTags.map((tag) => tag.xmlid));
const knownDepreciationXmlids = new Set(depreciationModels.map((model) => model.xmlid));
for (const tax of taxes) {
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(original)) {
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
    }
  }
  for (const child of tax.childrenTaxXmlids) {
    if (!knownTaxXmlids.has(child)) {
      throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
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
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const account of accounts) {
  for (const tag of account.tagXmlids) {
    if (tag.startsWith('l10n_au_') && !knownAccountTagXmlids.has(tag)) {
      throw new Error(`dangling account tag_ids: ${account.xmlid} -> ${tag}`);
    }
  }
  for (const tax of account.taxXmlids) {
    if (!knownTaxXmlids.has(tax)) {
      throw new Error(`dangling account tax_ids: ${account.xmlid} -> ${tax}`);
    }
  }
  if (
    account.depreciationModelXmlid &&
    !knownDepreciationXmlids.has(account.depreciationModelXmlid)
  ) {
    throw new Error(
      `dangling depreciation_model_id: ${account.xmlid} -> ${account.depreciationModelXmlid}`,
    );
  }
}

const bundle = {
  provenance: {
    module: 'l10n_au',
    template: 'au',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-au.csv',
      'data/template/account.tax-au.csv',
      'data/template/account.tax.group-au.csv',
      'data/template/account.fiscal.position-au.csv',
      'data/template/account.depreciation.model-au.csv',
      'data/account.account.tag.csv',
      'data/account_tax_template_data.xml (account.account.tag records only)',
    ],
    reportXml: 'data/bas_a.xml ... data/bas_y.xml (parsed by generate/report.ts)',
  },
  counts,
  accountTags,
  accounts,
  depreciationModels,
  taxGroups,
  fiscalPositions,
  taxes,
  taxTagNames,
};
await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
