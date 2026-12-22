/**
 * One-off generator for the Guinea (l10n_gn) deployment bundles.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_gn template sources
 * and emits lib/bundle.json (chart data) and lib/report-bundle.json (VAT
 * report structure). Run from anywhere:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-gn/generate/bundle.ts
 *
 * ODOO_OLD defaults to ../odoo-old next to the repository root.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_gn/data/template/account.tax-gn.csv
 *   addons/l10n_gn/data/template/account.tax-gn_syscebnl.csv
 *   addons/l10n_gn/data/template/account.tax.group-gn.csv
 *   addons/l10n_gn/data/template/account.tax.group-gn_syscebnl.csv
 *   addons/l10n_gn/data/template/account.fiscal.position-gn.csv
 *   addons/l10n_gn/data/template/account.fiscal.position-gn_syscebnl.csv
 *   addons/l10n_gn/data/account_tax_report_data.xml
 *
 * Parsing mirrors account.chart.template._parse_csv
 * (addons/account/models/chart_template.py:1347-1400). The generator asserts
 * every expected count and cross-reference and fails loudly on drift.
 */
import { resolve } from 'node:path';

import { buildChartBundle, type ChartBundle } from './chart';
import { parseCsv, toObjects } from './csv';
import { parseOdooXmlRecords } from './odoo-xml';
import { buildReportBundle, type TaxReport } from './report';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const gnDir = resolve(odooOld, 'addons/l10n_gn');
const outBundle = resolve(generatorDir, '../lib/bundle.json');
const outReport = resolve(generatorDir, '../lib/report-bundle.json');

const readText = (relPath: string): Promise<string> => Bun.file(resolve(gnDir, relPath)).text();

const readCsv = async (relPath: string): Promise<Record<string, string>[]> =>
  toObjects(parseCsv(await readText(relPath)));

const loadChart = async (code: string): Promise<ChartBundle> =>
  buildChartBundle({
    tax: await readCsv(`data/template/account.tax-${code}.csv`),
    group: await readCsv(`data/template/account.tax.group-${code}.csv`),
    position: await readCsv(`data/template/account.fiscal.position-${code}.csv`),
  });

const charts = {
  gn: await loadChart('gn'),
  gn_syscebnl: await loadChart('gn_syscebnl'),
};

interface ChartCounts {
  readonly taxGroups: number;
  readonly fiscalPositions: number;
  readonly taxes: number;
  readonly repartitionLines: number;
  readonly tagNames: number;
  readonly fiscalPositionLinks: number;
  readonly originalTaxLinks: number;
}

const countsOf = (chart: ChartBundle): ChartCounts => ({
  taxGroups: chart.taxGroups.length,
  fiscalPositions: chart.fiscalPositions.length,
  taxes: chart.taxes.length,
  repartitionLines: chart.taxes.reduce((n, tax) => n + tax.repartitionLines.length, 0),
  tagNames: chart.taxes.reduce(
    (n, tax) => n + tax.repartitionLines.reduce((m, line) => m + line.tagNames.length, 0),
    0,
  ),
  fiscalPositionLinks: chart.taxes.reduce((n, tax) => n + tax.fiscalPositionXmlids.length, 0),
  originalTaxLinks: chart.taxes.reduce((n, tax) => n + tax.originalTaxXmlids.length, 0),
});

const expectedCounts: ChartCounts = {
  taxGroups: 2,
  fiscalPositions: 2,
  taxes: 7,
  repartitionLines: 28,
  tagNames: 20,
  fiscalPositionLinks: 7,
  originalTaxLinks: 3,
};

const counts: Record<string, ChartCounts> = {};
for (const [code, chart] of Object.entries(charts)) {
  const actual = countsOf(chart);
  for (const key of Object.keys(expectedCounts) as (keyof ChartCounts)[]) {
    if (actual[key] !== expectedCounts[key]) {
      throw new Error(
        `count drift: ${code}.${key} = ${actual[key]}, expected ${expectedCounts[key]}`,
      );
    }
  }
  counts[code] = actual;

  const groups = new Set(chart.taxGroups.map((group) => group.xmlid));
  const positions = new Set(chart.fiscalPositions.map((position) => position.xmlid));
  const taxes = new Set(chart.taxes.map((tax) => tax.xmlid));
  const accountPrefix = code === 'gn' ? 'pcg_' : 'syscebnl_';
  for (const tax of chart.taxes) {
    if (tax.taxGroupXmlid && !groups.has(tax.taxGroupXmlid)) {
      throw new Error(`dangling tax_group_id: ${tax.xmlid} -> ${tax.taxGroupXmlid}`);
    }
    for (const position of tax.fiscalPositionXmlids) {
      if (!positions.has(position)) {
        throw new Error(`dangling fiscal_position_ids: ${tax.xmlid} -> ${position}`);
      }
    }
    for (const original of tax.originalTaxXmlids) {
      if (!taxes.has(original)) {
        throw new Error(`dangling original_tax_ids: ${tax.xmlid} -> ${original}`);
      }
    }
    for (const line of tax.repartitionLines) {
      if (line.accountXmlid !== null && !line.accountXmlid.startsWith(accountPrefix)) {
        throw new Error(
          `${code} repartition account ${line.accountXmlid} is not a ${accountPrefix} account`,
        );
      }
    }
  }
}

const report: TaxReport = buildReportBundle(
  parseOdooXmlRecords(await readText('data/account_tax_report_data.xml')),
);

const expressions = report.lines.flatMap((line) => line.expressions);
const reportCounts = {
  columns: report.columns.length,
  lines: report.lines.length,
  rootLines: report.lines.filter((line) => line.parentXmlid === null).length,
  expressions: expressions.length,
  taxTagExpressions: expressions.filter((expression) => expression.engine === 'tax_tags').length,
  aggregationExpressions: expressions.filter((expression) => expression.engine === 'aggregation')
    .length,
};
const expectedReportCounts: Record<keyof typeof reportCounts, number> = {
  columns: 2,
  lines: 13,
  rootLines: 3,
  expressions: 20,
  taxTagExpressions: 11,
  aggregationExpressions: 9,
};
for (const key of Object.keys(expectedReportCounts) as (keyof typeof reportCounts)[]) {
  if (reportCounts[key] !== expectedReportCounts[key]) {
    throw new Error(`report count drift: ${key} = ${reportCounts[key]}`);
  }
}

const lineCodes = new Set(report.lines.map((line) => line.code));
const reportTags = new Set(expressions.flatMap((expression) => expression.references.tags));
for (const expression of expressions) {
  for (const code of expression.references.lineCodes) {
    if (!lineCodes.has(code)) {
      throw new Error(`${expression.xmlid} aggregates unknown line ${code}`);
    }
  }
}
for (const [code, chart] of Object.entries(charts)) {
  for (const tax of chart.taxes) {
    for (const line of tax.repartitionLines) {
      for (const tag of line.tagNames) {
        // _get_tag_mapper raises RedirectWarning for a tax tag the report does not create.
        if (!reportTags.has(tag)) {
          throw new Error(`${code} tax ${tax.xmlid} uses tag ${tag} missing from the report`);
        }
      }
    }
  }
}

const bundle = {
  provenance: {
    module: 'l10n_gn',
    odooCommit: '67611077d3ee',
    sources: [
      'data/template/account.tax-gn.csv',
      'data/template/account.tax-gn_syscebnl.csv',
      'data/template/account.tax.group-gn.csv',
      'data/template/account.tax.group-gn_syscebnl.csv',
      'data/template/account.fiscal.position-gn.csv',
      'data/template/account.fiscal.position-gn_syscebnl.csv',
    ],
  },
  counts,
  charts,
};

await Bun.write(outBundle, `${JSON.stringify(bundle, null, 2)}\n`);
await Bun.write(outReport, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(
  `wrote ${outBundle}\n${JSON.stringify(counts, null, 2)}\n` +
    `wrote ${outReport}\n${JSON.stringify(reportCounts, null, 2)}\n`,
);
