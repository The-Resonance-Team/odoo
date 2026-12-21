/**
 * One-off generator for the United Arab Emirates (l10n_ae) chart/tax bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ae template sources
 * and emits lib/bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ae/generate/bundle.ts
 *
 * (ODOO_OLD defaults to ../odoo-old next to the repository root.)
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ae/data/template/account.account-ae.csv (239 accounts)
 *   addons/l10n_ae/data/template/account.depreciation.model-ae.csv (5 models)
 *   addons/l10n_ae/data/template/account.tax.group-ae.csv (5 groups)
 *   addons/l10n_ae/data/template/account.fiscal.position-ae.csv (9 positions)
 *   addons/l10n_ae/data/template/account.tax-ae.csv (19 taxes)
 *   addons/l10n_ae/data/l10n_ae_data.xml (1 country group)
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): a row with an `id`
 * starts a record; following rows without an `id` are continuations that
 * append one `repartition_line_ids` entry each. Empty values are skipped.
 * Tax tags split on TAX_TAG_DELIMITER '||' (:33, :1344).
 *
 * The generator asserts every expected count and fails loudly on drift. Its
 * JSON output is then formatted with `bun fmt` (the repository formatter).
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { parseTaxCsv } from './tax-csv';
import { boolOf, countryCodeOf, optionalText, splitList, text } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_ae');
const outFile = resolve(generatorDir, '../lib/bundle.json');

async function readText(relPath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relPath)).text();
}

async function readCsv(relPath: string): Promise<Record<string, string>[]> {
  return toObjects(parseCsv(await readText(relPath)));
}

const TAX_TAG_DELIMITER = '||';

const accountRows = await readCsv('data/template/account.account-ae.csv');
const depreciationRows = await readCsv('data/template/account.depreciation.model-ae.csv');
const groupRows = await readCsv('data/template/account.tax.group-ae.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-ae.csv');
const taxRows = await readCsv('data/template/account.tax-ae.csv');

const accounts = accountRows.map((r) => ({
  xmlid: r['id'],
  name: text(r['name'] ?? '', { ar_001: r['name@ar_001'] ?? '' }),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  active: boolOf(r['active'] ?? ''),
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  parentXmlid: r['parent_id'] || null,
  description: optionalText(r['description'] ?? '', { ar: r['description@ar'] ?? '' }),
  depreciationModelXmlid: r['depreciation_model_id'] || null,
}));

const depreciationModels = depreciationRows.map((r) => ({
  xmlid: r['id'],
  method: r['method'] ?? '',
  methodNumber: Number(r['method_number'] ?? '0'),
  methodPeriod: Number(r['method_period'] ?? '0'),
  methodProgressFactor: r['method_progress_factor'] || null,
}));

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'],
  name: text(r['name'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'AE',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'],
  sequence: Number(r['sequence'] ?? '0'),
  name: text(r['name'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  stateXmlids: splitList(r['state_ids'] ?? '', ','),
}));

const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id']);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    name: text(top['name'] ?? ''),
    description: optionalText(top['description'] ?? ''),
    invoiceLabel: optionalText(top['invoice_label'] ?? ''),
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    // The AE tax CSV has no active column: Odoo default true.
    active: true,
    taxGroupXmlid: top['tax_group_id'] || null,
    childrenTaxXmlids: splitList(top['children_tax_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    priceIncludeOverride: top['price_include_override'] || null,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
      factorPercent: line['factor_percent'] ?? '100',
      useInTaxClosing: boolOf(line['use_in_tax_closing'] ?? ''),
    })),
  };
});

// l10n_ae_data.xml: the one res.country.group record (noupdate).
const countryGroupXml = await readText('data/l10n_ae_data.xml');
const countryGroups = [
  ...countryGroupXml.matchAll(
    /<record id="([^"]+)" model="res\.country\.group">([\s\S]*?)<\/record>/g,
  ),
].map((m) => {
  const body = m[2] ?? '';
  const field = (name: string): string => {
    const f = new RegExp(`<field name="${name}"[^>]*>([^<]*)</field>`).exec(body);
    return f?.[1]?.trim() ?? '';
  };
  const countryCodes = [...body.matchAll(/ref\('base\.([a-z]+)'\)/g)].map((x) =>
    (x[1] ?? '').toUpperCase(),
  );
  return {
    xmlid: m[1] ?? '',
    code: field('code'),
    name: text(field('name')),
    countryCodes,
  };
});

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
  countryGroups: countryGroups.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  divisionTaxes: taxes.filter((t) => t.amountType === 'division').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  filiationLinks: taxes.reduce((sum, t) => sum + t.childrenTaxXmlids.length, 0),
  alternativeLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 239,
  depreciationModels: 5,
  taxGroups: 5,
  fiscalPositions: 9,
  countryGroups: 1,
  taxes: 18,
  percentTaxes: 17,
  divisionTaxes: 1,
  groupTaxes: 0,
  repartitionLines: 76,
  tagNames: 26,
  filiationLinks: 0,
  alternativeLinks: 8,
  fiscalPositionLinks: 22,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

// Every reference must resolve inside the bundle.
const knownAccountXmlids = new Set(accounts.map((a) => a.xmlid));
const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const knownDepreciationXmlids = new Set(depreciationModels.map((d) => d.xmlid));
for (const account of accounts) {
  if (account.parentXmlid && !knownAccountXmlids.has(account.parentXmlid)) {
    throw new Error(`dangling parent_id: ${account.xmlid} -> ${account.parentXmlid}`);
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
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_ae',
    template: 'ae',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-ae.csv',
      'data/template/account.depreciation.model-ae.csv',
      'data/template/account.tax.group-ae.csv',
      'data/template/account.fiscal.position-ae.csv',
      'data/template/account.tax-ae.csv',
      'data/l10n_ae_data.xml',
    ],
    reportXml: 'data/account_tax_report_data.xml (parsed separately into report-bundle.json)',
  },
  counts,
  accounts,
  depreciationModels,
  taxGroups,
  fiscalPositions,
  countryGroups,
  taxes,
  tagNames,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
