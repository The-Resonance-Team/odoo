/**
 * One-off generator for the Nigeria (l10n_ng) report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_ng data XML and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-ng/generate/report.ts
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_ng/data/tax_report.xml (VAT Report)
 *   addons/l10n_ng/data/withholding_vat_report.xml (WH VAT Returns (form 006))
 *
 * Normalization (sequences, hierarchy levels, formula shortcuts, foldability)
 * lives in report-model.ts. The generator asserts every expected count and
 * fails loudly on drift. Format the emitted JSON with `bun fmt` afterwards.
 */
import { resolve } from 'node:path';

import { NG_TAG_NAMES } from '../lib/bundle';
import { recordsOf, toReport, type TaxReport } from './report-model';
import { childrenOf, parseXml, type XmlNode } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const l10nDir = resolve(odooOld, 'addons/l10n_ng');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

async function readReports(relPath: string): Promise<TaxReport[]> {
  const root = parseXml(await Bun.file(resolve(l10nDir, relPath)).text());
  const odoo = childrenOf(root, 'odoo')[0] as XmlNode;
  return recordsOf(odoo)
    .filter((record) => record.model === 'account.report')
    .map(toReport);
}

const reports = [
  ...(await readReports('data/tax_report.xml')),
  ...(await readReports('data/withholding_vat_report.xml')),
];

const summary = reports.map((report) => ({
  xmlid: report.xmlid,
  columns: report.columns.length,
  lines: report.lines.length,
  expressions: report.lines.reduce((sum, line) => sum + line.expressions.length, 0),
  shortcutExpressions: report.lines.reduce(
    (sum, line) =>
      sum + line.expressions.filter((expression) => expression.origin === 'shortcut').length,
    0,
  ),
}));

const expected = [
  { xmlid: 'l10n_ng_tax_report', columns: 1, lines: 27, expressions: 28, shortcutExpressions: 8 },
  { xmlid: 'l10n_ng_wh_vat_report', columns: 1, lines: 2, expressions: 2, shortcutExpressions: 0 },
];
if (JSON.stringify(summary) !== JSON.stringify(expected)) {
  throw new Error(`count drift: ${JSON.stringify(summary)} expected ${JSON.stringify(expected)}`);
}

const knownTags = new Set(NG_TAG_NAMES);
const reportOnlyTags = reports.map((report) => {
  const tags = new Set(
    report.lines.flatMap((line) =>
      line.expressions.flatMap((expression) => expression.references.tags),
    ),
  );
  return [...tags].filter((tag) => !knownTags.has(tag)).sort();
});
if (JSON.stringify(reportOnlyTags) !== JSON.stringify([['100', '15'], []])) {
  throw new Error(`tag drift: ${JSON.stringify(reportOnlyTags)}`);
}

await Bun.write(outFile, `${JSON.stringify({ reports }, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(summary, null, 2)}\n`);
