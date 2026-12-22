/**
 * One-off generator for the Serbia (l10n_rs) deployment data.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_rs sources and emits
 * lib/bundle.json (chart rows) and lib/report-bundle.json (VAT report
 * structure). Run from the repository root with the reference checkout:
 *
 *   bun run packages/addon-l10n-rs/generate/bundle.ts /path/to/odoo-old/addons/l10n_rs
 *   bun fmt packages/addon-l10n-rs   # the committed JSON is oxfmt output
 *
 * Every count below is pinned from the pinned sources; the generator fails
 * loudly on drift instead of writing a bundle with silently changed data.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { buildChart } from './chart';
import { buildReport } from './report';

const referenceDir = process.argv[2];
if (!referenceDir) {
  throw new Error(
    'usage: bun run packages/addon-l10n-rs/generate/bundle.ts <l10n_rs reference dir>',
  );
}
const outDir = resolve(import.meta.dir, '../lib');
const read = (relPath: string): string => readFileSync(resolve(referenceDir, relPath), 'utf8');

const chart = buildChart(read);
const report = buildReport(read('data/account_tax_report_data.xml'));

const tagNames = [
  ...new Set(chart.taxes.flatMap((tax) => tax.repartitionLines.flatMap((l) => l.tagNames))),
];
const expressions = report.lines.flatMap((line) => line.expressions);
const reportLineCodes = new Set(report.lines.flatMap((line) => (line.code ? [line.code] : [])));
const reportTagNames = [...new Set(expressions.flatMap((e) => e.references.tags))];

const counts = {
  accounts: chart.accounts.length,
  taxGroups: chart.taxGroups.length,
  taxes: chart.taxes.length,
  repartitionLines: chart.taxes.reduce((n, tax) => n + tax.repartitionLines.length, 0),
  distinctTagNames: tagNames.length,
  tagReferences: chart.taxes.reduce(
    (n, tax) => n + tax.repartitionLines.reduce((m, l) => m + l.tagNames.length, 0),
    0,
  ),
  fiscalPositions: chart.fiscalPositions.length,
  fiscalPositionAccountMappings: chart.fiscalPositions.reduce(
    (n, position) => n + position.accountMappings.length,
    0,
  ),
  fiscalPositionTaxLinks: chart.taxes.reduce((n, tax) => n + tax.fiscalPositionXmlids.length, 0),
  reportColumns: report.columns.length,
  reportLines: report.lines.length,
  reportExpressions: expressions.length,
  reportTaxTags: expressions.filter((e) => e.engine === 'tax_tags').length,
  reportAggregation: expressions.filter((e) => e.engine === 'aggregation').length,
};

const expected: Record<keyof typeof counts, number> = {
  accounts: 420,
  taxGroups: 4,
  taxes: 13,
  repartitionLines: 52,
  distinctTagNames: 12,
  tagReferences: 25,
  fiscalPositions: 2,
  fiscalPositionAccountMappings: 1,
  fiscalPositionTaxLinks: 13,
  reportColumns: 1,
  reportLines: 24,
  reportExpressions: 17,
  reportTaxTags: 12,
  reportAggregation: 5,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const unique = (values: readonly string[], what: string): Set<string> => {
  const set = new Set(values);
  if (set.size !== values.length) throw new Error(`duplicate ${what} xmlid`);
  return set;
};
const accountXmlids = unique(
  chart.accounts.map((r) => r.xmlid),
  'account',
);
const taxXmlids = unique(
  chart.taxes.map((r) => r.xmlid),
  'tax',
);
const groupXmlids = unique(
  chart.taxGroups.map((r) => r.xmlid),
  'tax group',
);
const positionXmlids = unique(
  chart.fiscalPositions.map((r) => r.xmlid),
  'fiscal position',
);
unique(
  report.lines.map((r) => r.xmlid),
  'report line',
);
unique(
  expressions.map((r) => r.xmlid),
  'report expression',
);

// code_digits '4' pads every active account code on the right with '0'
// (chart_template.py:548-553); the padded codes must stay unique.
const paddedCodes = new Set(chart.accounts.map((r) => r.code.padEnd(4, '0')));
if (paddedCodes.size !== chart.accounts.length)
  throw new Error('account codes collide after padding');

for (const tax of chart.taxes) {
  if (tax.taxGroupXmlid && !groupXmlids.has(tax.taxGroupXmlid)) {
    throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
  }
  for (const fp of tax.fiscalPositionXmlids) {
    if (!positionXmlids.has(fp))
      throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${fp}`);
  }
  for (const original of tax.originalTaxXmlids) {
    if (!taxXmlids.has(original))
      throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
  }
  for (const line of tax.repartitionLines) {
    if (line.accountXmlid && !accountXmlids.has(line.accountXmlid)) {
      throw new Error(`dangling repartition account_id: ${tax.xmlid} -> ${line.accountXmlid}`);
    }
  }
}
for (const position of chart.fiscalPositions) {
  for (const mapping of position.accountMappings) {
    for (const xmlid of [mapping.sourceAccountXmlid, mapping.destinationAccountXmlid]) {
      if (!accountXmlids.has(xmlid))
        throw new Error(`dangling fiscal position account: ${position.xmlid} -> ${xmlid}`);
    }
  }
}
for (const tag of reportTagNames) {
  if (!tagNames.includes(tag)) throw new Error(`report reads tag ${tag} that no tax defines`);
}
for (const expression of expressions) {
  for (const code of expression.references.lineCodes) {
    if (!reportLineCodes.has(code)) throw new Error(`aggregation reads unknown line code ${code}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_rs',
    template: 'rs',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.account-rs.csv',
      'data/template/account.tax.group-rs.csv',
      'data/template/account.tax-rs.csv',
      'data/template/account.fiscal.position-rs.csv',
    ],
  },
  counts,
  ...chart,
};

await Bun.write(resolve(outDir, 'bundle.json'), `${JSON.stringify(bundle, null, 2)}\n`);
await Bun.write(resolve(outDir, 'report-bundle.json'), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(
  `wrote lib/bundle.json and lib/report-bundle.json\n${JSON.stringify(counts, null, 2)}\n`,
);
