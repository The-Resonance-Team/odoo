/**
 * One-off generator for the Dutch deployment bundle and VAT report structure.
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_nl sources and writes
 * lib/bundle.json and lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD_ADDONS=/path/to/odoo-old/addons \
 *     bun run packages/addon-l10n-nl/generate/bundle.ts
 *
 * The default ODOO_OLD_ADDONS is `../odoo-old/addons` next to the repository.
 * Expected counts are pinned below: the generator fails loudly on drift.
 */
import { resolve } from 'node:path';

import type { NlReportLine } from '../lib/report-types';
import { normalizeNlTaxTagName, parseNlTaxTagFormula } from '../lib/tax-tag-name';
import type { NlChartCounts } from '../lib/types';
import { buildChartBundle } from './chart';
import { buildReportBundle } from './report';

const ODOO_COMMIT = '67611077d3ee';
/** Report tax tags that no tax repartition line in the tax CSV refers to. */
const REPORT_ONLY_TAX_TAGS = [
  '1d (BTW)',
  '1d (omzet)',
  '1e (BTW)',
  '5d (BTW)',
  '5e (BTW)',
  '5f (BTW)',
];
const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const addonsDir =
  process.env['ODOO_OLD_ADDONS'] ?? process.argv[2] ?? resolve(repoRoot, '../odoo-old/addons');
const l10nDir = resolve(addonsDir, 'l10n_nl');
const outDir = resolve(generatorDir, '../lib');

async function read(relativePath: string): Promise<string> {
  return Bun.file(resolve(l10nDir, relativePath)).text();
}

function allReportLines(lines: readonly NlReportLine[]): NlReportLine[] {
  return lines.flatMap((line) => [line, ...allReportLines(line.children)]);
}

const chart = await buildChartBundle(read, {
  module: 'l10n_nl',
  template: 'nl',
  odooCommit: ODOO_COMMIT,
  sources: [
    'data/template/account.account-nl.csv',
    'data/template/account.tax.group-nl.csv',
    'data/template/account.tax-nl.csv',
    'data/template/account.fiscal.position-nl.csv',
    'data/account_account_tag.xml',
    'data/res_country_group.xml',
  ],
});
const { counts: reportCounts, report } = buildReportBundle(
  await read('data/account_tax_report_data.xml'),
);

const reportTagNames = new Set(
  allReportLines(report.lines)
    .flatMap((line) => line.expressions)
    .filter((expression) => expression.engine === 'tax_tags')
    .map((expression) => parseNlTaxTagFormula(expression.formula).tagName),
);
const chartTagNames = new Set(
  chart.taxes.flatMap((tax) =>
    tax.repartitionLines.flatMap((line) => line.tagNames.map(normalizeNlTaxTagName)),
  ),
);
const withoutReport = [...chartTagNames].filter((name) => !reportTagNames.has(name)).sort();
const withoutChart = [...reportTagNames].filter((name) => !chartTagNames.has(name)).sort();
if (withoutReport.length > 0) {
  throw new Error(`tax CSV tags not created by the report: ${withoutReport.join(', ')}`);
}
if (JSON.stringify(withoutChart) !== JSON.stringify(REPORT_ONLY_TAX_TAGS)) {
  throw new Error(`unexpected report-only tax tags: ${withoutChart.join(', ')}`);
}

const EXPECTED: NlChartCounts & typeof reportCounts = {
  accountRows: 350,
  accountTags: 48,
  taxGroups: 3,
  fiscalPositions: 6,
  taxes: 31,
  repartitionLines: 144,
  taxTagNames: 19,
  fiscalPositionTaxLinks: 46,
  fiscalPositionAccountMappings: 15,
  columns: 2,
  lines: 26,
  expressions: 36,
  taxTagExpressions: 25,
  aggregationExpressions: 11,
};
const actual = { ...chart.counts, ...reportCounts };
for (const key of Object.keys(EXPECTED) as (keyof typeof EXPECTED)[]) {
  if (actual[key] !== EXPECTED[key]) {
    throw new Error(`count drift: ${key} = ${actual[key]}, expected ${EXPECTED[key]}`);
  }
}

await Bun.write(resolve(outDir, 'bundle.json'), `${JSON.stringify(chart, null, 2)}\n`);
await Bun.write(
  resolve(outDir, 'report-bundle.json'),
  `${JSON.stringify({ report, counts: reportCounts }, null, 2)}\n`,
);
process.stdout.write(
  `${JSON.stringify({ counts: actual, tagsWithoutReport: withoutReport, reportTagsWithoutChart: withoutChart }, null, 2)}\n`,
);
