/**
 * One-off generator for the Mauritius (l10n_mu_account) deployment bundle.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_mu_account template
 * sources and emits lib/bundle.json and lib/report-bundle.json. Run from the
 * repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-mu/generate/bundle.ts
 *
 * Odoo 20 has no addons/l10n_mu directory: the Mauritius localization is
 * addons/l10n_mu_account, whose manifest covers country 'mu'.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_mu_account/data/template/account.account-mu.csv
 *   addons/l10n_mu_account/data/template/account.tax.group-mu.csv
 *   addons/l10n_mu_account/data/template/account.fiscal.position-mu.csv
 *   addons/l10n_mu_account/data/template/account.tax-mu.csv
 *   addons/l10n_mu_account/data/tax_report-mu.xml
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400): empty values are
 * skipped, so a missing column means Odoo's model default. The tax CSV has no
 * include_base_amount, children_tax_ids or sequence column.
 *
 * The generator asserts every expected count and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { buildTaxReport, countReport } from './report';
import { parseCsv, toObjects } from './csv';
import { boolOf, countryCodeOf, splitList, translated } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_mu_account');
const bundleFile = resolve(generatorDir, '../lib/bundle.json');
const reportFile = resolve(generatorDir, '../lib/report-bundle.json');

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

/** Same record assembly as Odoo's _parse_csv: an id starts a record, empty id continues it. */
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

const taxRows = await readCsv('data/template/account.tax-mu.csv');
const groupRows = await readCsv('data/template/account.tax.group-mu.csv');
const fpRows = await readCsv('data/template/account.fiscal.position-mu.csv');
const accountRows = await readCsv('data/template/account.account-mu.csv');
const parsedTaxes = parseTaxCsv(taxRows);
const taxXmlids = taxRows.filter((r) => r['id']).map((r) => r['id'] as string);

const taxes = taxXmlids.map((xmlid) => {
  const rec = parsedTaxes.get(xmlid);
  if (!rec) throw new Error(`internal: missing parsed record for ${xmlid}`);
  const top = rec.top;
  return {
    xmlid,
    // account.tax.sequence defaults to 1 (account_tax.py:115); the CSV has no column.
    sequence: Number(top['sequence'] ?? '1'),
    description: top['description'] ? translated(top['description']) : null,
    invoiceLabel: top['invoice_label'] ? translated(top['invoice_label']) : null,
    name: translated(top['name'] ?? ''),
    amount: top['amount'] ?? null,
    amountType: top['amount_type'] || 'percent',
    typeTaxUse: top['type_tax_use'] ?? '',
    taxGroupXmlid: top['tax_group_id'] || null,
    fiscalPositionXmlids: splitList(top['fiscal_position_ids'] ?? '', ','),
    originalTaxXmlids: splitList(top['original_tax_ids'] ?? '', ','),
    includeBaseAmount: boolOf(top['include_base_amount'] ?? '') ?? false,
    repartitionLines: rec.repartition.map((line) => ({
      repartitionType: line['repartition_type'] ?? '',
      documentType: line['document_type'] ?? '',
      factorPercent: line['factor_percent'] ?? '100',
      tagNames: splitList(line['tag_ids'] ?? '', '||'),
      accountXmlid: line['account_id'] || null,
    })),
  };
});

const taxGroups = groupRows.map((r) => ({
  xmlid: r['id'] as string,
  name: translated(r['name'] ?? ''),
  countryCode: countryCodeOf(r['country_id'] ?? '') ?? 'MU',
}));

const fiscalPositions = fpRows.map((r) => ({
  xmlid: r['id'] as string,
  sequence: Number(r['sequence'] ?? '0'),
  name: translated(r['name'] ?? ''),
  autoApply: boolOf(r['auto_apply'] ?? '') ?? false,
  vatRequired: boolOf(r['vat_required'] ?? '') ?? false,
  active: boolOf(r['active'] ?? '') ?? true,
  countryCode: countryCodeOf(r['country_id'] ?? ''),
  countryGroupXmlid: r['country_group_id'] || null,
}));

const accounts = accountRows.map((r) => ({
  xmlid: r['id'] as string,
  code: r['code'] ?? '',
  name: translated(r['name'] ?? ''),
  accountType: r['account_type'] ?? '',
  reconcile: boolOf(r['reconcile'] ?? ''),
  nonTrade: boolOf(r['non_trade'] ?? ''),
  tagXmlids: splitList(r['tag_ids'] ?? '', ','),
}));

const tagNames = [
  ...new Set(taxes.flatMap((t) => t.repartitionLines.flatMap((l) => l.tagNames))),
].sort();

const report = buildTaxReport(await readText('data/tax_report-mu.xml'));
const reportCounts = countReport(report);

const counts = {
  accountRows: accounts.length,
  taxGroups: taxGroups.length,
  fiscalPositions: fiscalPositions.length,
  taxes: taxes.length,
  percentTaxes: taxes.filter((t) => t.amountType === 'percent').length,
  groupTaxes: taxes.filter((t) => t.amountType === 'group').length,
  repartitionLines: taxes.reduce((sum, t) => sum + t.repartitionLines.length, 0),
  tagNames: taxes.reduce(
    (sum, t) => sum + t.repartitionLines.reduce((n, l) => n + l.tagNames.length, 0),
    0,
  ),
  distinctTagNames: tagNames.length,
  fiscalPositionLinks: taxes.reduce((sum, t) => sum + t.fiscalPositionXmlids.length, 0),
  originalTaxLinks: taxes.reduce((sum, t) => sum + t.originalTaxXmlids.length, 0),
};

const expected: Record<keyof typeof counts, number> = {
  accountRows: 42,
  taxGroups: 2,
  fiscalPositions: 2,
  taxes: 12,
  percentTaxes: 12,
  groupTaxes: 0,
  repartitionLines: 48,
  tagNames: 34,
  distinctTagNames: 17,
  fiscalPositionLinks: 12,
  originalTaxLinks: 4,
};
const expectedReport: Record<keyof typeof reportCounts, number> = {
  columns: 3,
  lines: 37,
  expressions: 44,
  taxTagsExpressions: 20,
  aggregationExpressions: 16,
  externalExpressions: 8,
  tagReferences: 20,
  lineCodeReferences: 45,
};

const drift: Record<string, { actual: number; expected: number }> = {};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) drift[key] = { actual: counts[key], expected: expected[key] };
}
for (const key of Object.keys(expectedReport) as (keyof typeof reportCounts)[]) {
  if (reportCounts[key] !== expectedReport[key]) {
    drift[`report.${key}`] = { actual: reportCounts[key], expected: expectedReport[key] };
  }
}
if (Object.keys(drift).length > 0) {
  throw new Error(`count drift: ${JSON.stringify(drift)}`);
}

const knownTaxXmlids = new Set(taxXmlids);
const knownGroupXmlids = new Set(taxGroups.map((g) => g.xmlid));
const knownFpXmlids = new Set(fiscalPositions.map((f) => f.xmlid));
const knownAccountXmlids = new Set(accounts.map((a) => a.xmlid));
for (const tax of taxes) {
  if (tax.taxGroupXmlid && !knownGroupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!knownFpXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!knownTaxXmlids.has(original))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !knownAccountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
if (knownTaxXmlids.size !== taxes.length) throw new Error('duplicate tax xmlid');
if (knownAccountXmlids.size !== accounts.length) throw new Error('duplicate account xmlid');
if (new Set(accounts.map((a) => a.code)).size !== accounts.length) {
  throw new Error('duplicate account code');
}

const bundle = {
  provenance: {
    module: 'l10n_mu_account',
    template: 'mu',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-mu.csv',
      'data/template/account.tax.group-mu.csv',
      'data/template/account.fiscal.position-mu.csv',
      'data/template/account.tax-mu.csv',
    ],
    reportXml: 'data/tax_report-mu.xml',
  },
  counts,
  reportCounts,
  tagNames,
  accounts,
  taxGroups,
  fiscalPositions,
  taxes,
};

await Bun.write(bundleFile, `${JSON.stringify(bundle, null, 2)}\n`);
await Bun.write(reportFile, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(
  `wrote ${bundleFile} and ${reportFile}\n${JSON.stringify({ ...counts, ...reportCounts }, null, 2)}\n`,
);
