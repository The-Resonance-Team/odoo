/**
 * One-off generator for the Estonia (l10n_ee) deployment bundle and KMD
 * report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ee sources and emits
 * lib/bundle.json and lib/kmd-report.json. Run from the repository root:
 *
 *   ODOO_OLD_ROOT=/path/to/odoo-old bun run packages/addon-l10n-ee/generate/bundle.ts
 *
 * ODOO_OLD_ROOT defaults to ../odoo-old next to this repository when unset.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ee/data/template/account.account-ee.csv
 *   addons/l10n_ee/data/template/account.tax.group-ee.csv
 *   addons/l10n_ee/data/template/account.fiscal.position-ee.csv
 *   addons/l10n_ee/data/template/account.tax-ee.csv
 *   addons/l10n_ee/data/account_tax_report_data.xml
 *
 * CSV parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400) through records.ts;
 * tax tags split on TAX_TAG_DELIMITER '||' (:33, :1344). report.ts reads the
 * XML records. Every count below is asserted, so drift in the pinned source
 * fails loudly. The committed JSON is formatted: run
 * `bun fmt packages/addon-l10n-ee` after regenerating.
 */
import { resolve } from 'node:path';

import { parseCsv, toObjects } from './csv';
import { parseFiscalPositions, parseTaxCsv } from './records';
import { buildKmdReports } from './report';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const ODOO_COMMIT = '67611077d3ee';
const TAX_TAG_DELIMITER = '||';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooRoot = process.env.ODOO_OLD_ROOT ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooRoot, 'addons/l10n_ee');
const outBundle = resolve(generatorDir, '../lib/bundle.json');
const outReport = resolve(generatorDir, '../lib/kmd-report.json');

const readText = (relPath: string): Promise<string> => Bun.file(resolve(l10nDir, relPath)).text();

const readCsv = async (relPath: string): Promise<Record<string, string>[]> =>
  toObjects(parseCsv(await readText(relPath)));

// --- account.account -------------------------------------------------------
const accounts = (await readCsv('data/template/account.account-ee.csv')).map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? '', r['name@et'] ?? ''),
  code: r['code'] ?? '',
  accountType: r['account_type'] ?? '',
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
}));

// --- account.tax.group -----------------------------------------------------
const taxGroups = (await readCsv('data/template/account.tax.group-ee.csv')).map((r) => ({
  xmlid: r['id'] ?? '',
  name: translated(r['name'] ?? '', r['name@et'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'EE',
}));

// --- account.fiscal.position ----------------------------------------------
const fiscalPositions = [
  ...parseFiscalPositions(await readCsv('data/template/account.fiscal.position-ee.csv')).entries(),
].map(([xmlid, rec]) => ({
  xmlid,
  sequence: Number(rec.top['sequence'] ?? '0'),
  name: translated(rec.top['name'] ?? '', rec.top['name@et'] ?? ''),
  autoApply: boolOf(rec.top['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(rec.top['vat_required'] ?? '') ?? false,
  countryCode: countryCodeOf(rec.top['country_id'] ?? ''),
  countryGroupXmlid: rec.top['country_group_id'] || null,
  accountMappings: rec.accountMappings,
}));

// --- account.tax -----------------------------------------------------------
const taxRows = await readCsv('data/template/account.tax-ee.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);
const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error('internal: missing parsed record for ' + xmlid);
  const top = rec.top;
  return {
    xmlid,
    name: translated(top['name'] ?? '', top['name@et'] ?? ''),
    description: top['description'] ? translated(top['description'], '') : null,
    invoiceLegalNotes: top['invoice_legal_notes']
      ? translated(top['invoice_legal_notes'], '')
      : null,
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] ?? '',
    typeTaxUse: top['type_tax_use'] ?? '',
    sequence: Number(top['sequence'] ?? '1'),
    active: boolOf(top['active'] ?? '') ?? true,
    // AccountTaxL10nEe.l10nEeKmdInfCode (@map l10n_ee_kmd_inf_code),
    // l10n_ee/models/account_tax.py:7-17.
    kmdInfCode: top['l10n_ee_kmd_inf_code'] || null,
    taxGroupXmlid: top['tax_group_id'] || null,
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      tagNames: splitList(line['tag_ids'] ?? '', TAX_TAG_DELIMITER),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const tagNames: string[] = [];
const tagSeen = new Set<string>();
for (const tax of taxes) {
  for (const line of tax.repartitionLines) {
    for (const name of line.tagNames) {
      if (tagSeen.has(name)) continue;
      tagSeen.add(name);
      tagNames.push(name);
    }
  }
}

// --- referential integrity -------------------------------------------------
const accountXmlids = new Set(accounts.map((a) => a.xmlid));
const taxXmlidSet = new Set(taxXmlids);
const groupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const fpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const fail = (msg: string): never => {
  throw new Error(msg);
};
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid))
    fail('dangling tax_group_id: ' + tax.xmlid);
  for (const original of tax.originalTaxXmlids) {
    if (!taxXmlidSet.has(original))
      fail('dangling original_tax_ids: ' + tax.xmlid + ' -> ' + original);
  }
  for (const position of tax.fiscalPositionXmlids) {
    if (!fpXmlids.has(position))
      fail('dangling fiscal_position_ids: ' + tax.xmlid + ' -> ' + position);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      fail('dangling repartition account_id: ' + tax.xmlid + ' -> ' + line.accountXmlid);
    }
  }
  if (tax.kmdInfCode && !['1', '2', '11', '12'].includes(tax.kmdInfCode)) {
    fail('unknown KMD INF code: ' + tax.xmlid + ' -> ' + tax.kmdInfCode);
  }
}
for (const position of fiscalPositions) {
  for (const mapping of position.accountMappings) {
    if (!accountXmlids.has(mapping.srcXmlid))
      fail('dangling fiscal position src: ' + mapping.srcXmlid);
    if (!accountXmlids.has(mapping.destXmlid))
      fail('dangling fiscal position dest: ' + mapping.destXmlid);
  }
}

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  fiscalPositionAccountMappings: fiscalPositions.reduce((n, f) => n + f.accountMappings.length, 0),
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((n, t) => n + t.repartitionLines.length, 0),
  tagNames: tagNames.length,
  alternativeLinks: taxes.reduce((n, t) => n + t.originalTaxXmlids.length, 0),
  fiscalPositionLinks: taxes.reduce((n, t) => n + t.fiscalPositionXmlids.length, 0),
  kmdInfCodedTaxes: taxes.filter((t) => t.kmdInfCode !== null).length,
};

const bundle = {
  provenance: {
    odooCommit: ODOO_COMMIT,
    sources: [
      'addons/l10n_ee/data/template/account.account-ee.csv',
      'addons/l10n_ee/data/template/account.tax.group-ee.csv',
      'addons/l10n_ee/data/template/account.fiscal.position-ee.csv',
      'addons/l10n_ee/data/template/account.tax-ee.csv',
    ],
  },
  counts,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
  tagNames,
};

// --- KMD report XML --------------------------------------------------------
const kmd = buildKmdReports(await readText('data/account_tax_report_data.xml'));
const reportBundle = {
  provenance: {
    odooCommit: ODOO_COMMIT,
    source: 'addons/l10n_ee/data/account_tax_report_data.xml',
  },
  counts: kmd.counts,
  reports: kmd.reports,
};

// --- expected counts (drift guard) ----------------------------------------
const expectedCounts: Record<keyof typeof counts, number> = {
  accountRows: 212,
  taxGroups: 7,
  fiscalPositions: 4,
  fiscalPositionAccountMappings: 6,
  taxes: 62,
  percentTaxes: 62,
  groupTaxes: 0,
  repartitionLines: 290,
  tagNames: 34,
  alternativeLinks: 65,
  fiscalPositionLinks: 105,
  kmdInfCodedTaxes: 9,
};
const expectedReportCounts: Record<keyof typeof kmd.counts, number> = {
  reports: 2,
  columns: 1,
  lines: 31,
  expressions: 54,
  taxTagsExpressions: 39,
  aggregationExpressions: 13,
  externalExpressions: 2,
};

function assertCounts<T extends Record<string, number>>(
  actual: T,
  expected: T,
  label: string,
): void {
  for (const key of Object.keys(expected)) {
    if (actual[key] !== expected[key]) {
      throw new Error(
        label + ' count drift: ' + key + ' = ' + actual[key] + ', expected ' + expected[key],
      );
    }
  }
}
assertCounts(counts, expectedCounts, 'bundle');
assertCounts(kmd.counts, expectedReportCounts, 'report');

await Bun.write(outBundle, JSON.stringify(bundle, null, 2) + '\n');
await Bun.write(outReport, JSON.stringify(reportBundle, null, 2) + '\n');
