/**
 * One-off generator for the Korea (l10n_kr) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_kr template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-kr/generate/bundle.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_kr/data/template/account.account-kr.csv
 *   addons/l10n_kr/data/template/account.depreciation.model-kr.csv
 *   addons/l10n_kr/data/template/account.fiscal.position-kr.csv
 *   addons/l10n_kr/data/template/account.tax.group-kr.csv
 *   addons/l10n_kr/data/template/account.tax-kr.csv
 *   addons/l10n_kr/data/account.account.tag.csv
 *
 * The tax CSV is read with account.chart.template._parse_csv semantics
 * (addons/account/models/chart_template.py:1347-1400): a row with an id
 * starts a record; following id-less rows are continuations that append one
 * repartition line each. Empty values are skipped and tax tags split on
 * TAX_TAG_DELIMITER '||' (:33, :1344).
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, parseTaxCsv, splitList, translated } from './mappers';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
// The pinned Odoo checkout is a sibling of the repository by default; set
// ODOO_OLD_DIR when it lives elsewhere.
const odooOld = process.env.ODOO_OLD_DIR ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_kr');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  const file = Bun.file(resolve(l10nDir, relPath));
  const text = await file.text();
  return toObjects(parseCsv(text));
}

const TAX_TAG_DELIMITER = '||';

const accountRows = await readCsv('data/template/account.account-kr.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-kr.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-kr.csv');
const groupRows = await readCsv('data/template/account.tax.group-kr.csv');
const taxRows = await readCsv('data/template/account.tax-kr.csv');
const tagRows = await readCsv('data/account.account.tag.csv');

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  const isGroup = top['amount_type'] === 'group';
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@ko_KR'] ?? ''),
    description:
      top['description'] || top['description@ko_KR']
        ? translated(top['description'] ?? '', top['description@ko_KR'] ?? '')
        : null,
    invoiceLabel:
      top['invoice_label'] || top['invoice_label@ko_KR']
        ? translated(top['invoice_label'] ?? '', top['invoice_label@ko_KR'] ?? '')
        : null,
    taxGroupXmlid: top['tax_group_id'] || null,
    typeTaxUse: top['type_tax_use'] ?? '',
    amountType: top['amount_type'] ?? '',
    amount: isGroup ? null : (top['amount'] ?? null),
    active: boolOf(top['active'] ?? '') ?? true,
    priceIncludeOverride: top['price_include_override'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      factorPercent: line['factor_percent'] ?? '100',
      accountXmlid: line['account_id'] || null,
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
    })),
  };
});

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@ko_KR'] ?? ''),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  description: translated(r['description'] ?? '', r['description@ko_KR'] ?? ''),
  reconcile: boolOf(r['reconcile'] ?? ''),
  // Empty active means the Odoo default true.
  active: boolOf(r['active'] ?? '') ?? true,
  nonTrade: boolOf(r['non_trade'] ?? '') ?? false,
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
  parentXmlid: r['parent_id'] || null,
  depreciationModelXmlid: r['depreciation_model_id'] || null,
}));

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'],
  method: r['method'] ?? '',
  methodNumber: Number(r['method_number'] ?? '0'),
  methodPeriod: Number(r['method_period'] ?? '0'),
  methodProgressFactor: r['method_progress_factor'] || null,
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? '', r['name@ko_KR'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: translated(r['name'] ?? '', r['name@ko_KR'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'KR',
  precedingSubtotal:
    r['preceding_subtotal'] || r['preceding_subtotal@ko_KR']
      ? translated(r['preceding_subtotal'] ?? '', r['preceding_subtotal@ko_KR'] ?? '')
      : null,
}));

const tags = tagRows.map((r) => ({
  xmlid: r['id'],
  name: r['name'] ?? '',
  applicability: r['applicability'] ?? '',
  countryCode: countryCodeOf(r['country_id/id'] ?? ''),
  nameKo: r['name@ko_KR'] ?? '',
}));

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

const counts = {
  accountRows: accounts.length,
  depreciationModels: depreciationModels.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagRows: tags.length,
  tagNames: tagNames.length,
  filiationLinks: taxes.reduce((sum, t) => sum + t.childrenTaxXmlids.length, 0),
  alternativeLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 254,
  depreciationModels: 4,
  taxGroups: 6,
  fiscalPositions: 4,
  taxes: 20,
  percentTaxes: 19,
  groupTaxes: 1,
  repartitionLines: 88,
  tagRows: 31,
  tagNames: 29,
  filiationLinks: 2,
  alternativeLinks: 6,
  fiscalPositionLinks: 12,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const knownAccountXmlids = new Set(accounts.map((a) => a.xmlid));
const knownDepreciationXmlids = new Set(depreciationModels.map((d) => d.xmlid));
for (const tax of taxes) {
  for (const child of tax.childrenTaxXmlids) {
    if (!knownTaxXmlids.has(child))
      throw new Error(`dangling children_tax_ids: ${tax.xmlid} -> ${child}`);
  }
  for (const alt of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(alt))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${alt}`);
  }
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const account of accounts) {
  if (account.parentXmlid && !knownAccountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
  }
  if (
    account.depreciationModelXmlid &&
    !knownDepreciationXmlids.has(account.depreciationModelXmlid)
  ) {
    throw new Error(`dangling depreciation_model_id: ${account.xmlid}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_kr',
    template: 'kr',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-kr.csv',
      'data/template/account.depreciation.model-kr.csv',
      'data/template/account.fiscal.position-kr.csv',
      'data/template/account.tax.group-kr.csv',
      'data/template/account.tax-kr.csv',
      'data/account.account.tag.csv',
    ],
  },
  counts,
  accounts,
  depreciationModels,
  fiscalPositions,
  taxGroups,
  taxes,
  tags,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
