/**
 * One-off generator for the French tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_fr_account/data/tax_report_data.xml and emits
 * lib/tax-report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-fr/generate/tax-report.ts
 *
 * The XML declares 1 account.report, 2 account.report.column, 132
 * account.report.line and 347 account.report.expression records, plus 13
 * `aggregation_formula` shortcuts whose inverse creates/replaces a 'balance'
 * expression (account_report.py:581-649).
 *
 * Faithful computations reproduced here:
 * - `sequence`: Odoo's XML-loader auto_sequence counter, shared by every
 *   record of a model that has a sequence field (report, column and line;
 *   expression has none), in document order (odoo/tools/convert.py:473).
 * - `hierarchyLevel` and `foldability`: lib/report-rules.ts, ported from
 *   account_report.py:468-475 and :490-502.
 * - report filter defaults inherited from account.generic_tax_report
 *   (_compute_report_option_filter, account_report.py:249-265; root values
 *   from addons/account/data/account_reports_data.xml:6-13).
 */
import { resolve } from 'node:path';

import { reportLineFoldability, reportLineHierarchyLevel } from '../lib/report-rules';
import {
  collectRecords,
  evalOf,
  refOf,
  sequenceByRecord,
  textOf,
  translated,
} from './report-records';
import { parseXml } from './xml';

const generatorDir = import.meta.dir;
const odooOld = process.env.ODOO_OLD;
if (!odooOld) throw new Error('set ODOO_OLD to the pinned odoo-old checkout');
const sourceFile = resolve(odooOld, 'addons/l10n_fr_account/data/tax_report_data.xml');
const outFile = resolve(generatorDir, '../lib/tax-report-bundle.json');

const document = parseXml(await Bun.file(sourceFile).text());
const records = collectRecords(document);
const sequenceByIndex = sequenceByRecord(records);

const reportRecord = records.find((r) => r.model === 'account.report');
if (!reportRecord) throw new Error('no account.report record');
const columnRecords = records.filter((r) => r.model === 'account.report.column');
const lineRecords = records.filter((r) => r.model === 'account.report.line');
const expressionRecords = records.filter((r) => r.model === 'account.report.expression');

interface Expression {
  xmlid: string | null;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  origin: 'xml' | 'aggregation_formula';
  references: { tags: string[]; lineCodes: string[]; accountCodes: string[] };
}

const lineCodes = new Set(
  lineRecords.map((line) => textOf(line, 'code')).filter((code): code is string => Boolean(code)),
);

function references(engine: string, formula: string) {
  const tags: string[] = [];
  const lineCodesRead: string[] = [];
  const accountCodes: string[] = [];
  if (engine === 'tax_tags') {
    const tag = formula.trim().replace(/^-/, '').trim();
    if (tag) tags.push(tag);
  } else if (engine === 'aggregation') {
    for (const match of formula.matchAll(/([A-Za-z_][\w]*)\./g)) {
      const code = match[1] as string;
      if (lineCodes.has(code) && !lineCodesRead.includes(code)) lineCodesRead.push(code);
    }
  } else if (engine === 'account_codes') {
    for (const token of formula.split(/[^A-Za-z0-9_]+/)) {
      if (token) accountCodes.push(token);
    }
  }
  return { tags, lineCodes: lineCodesRead, accountCodes };
}

const expressionsByLine = new Map<string, Expression[]>();
for (const record of expressionRecords) {
  const line = record.parent;
  if (!line || line.model !== 'account.report.line') continue;
  const engine = textOf(record, 'engine') ?? '';
  const formula = textOf(record, 'formula') ?? '';
  const expression: Expression = {
    xmlid: record.id || null,
    label: textOf(record, 'label') ?? '',
    engine,
    formula,
    subformula: textOf(record, 'subformula'),
    dateScope: textOf(record, 'date_scope') ?? 'strict_range',
    carryoverTarget: textOf(record, 'carryover_target'),
    origin: 'xml',
    references: references(engine, formula),
  };
  expressionsByLine.set(line.id, [...(expressionsByLine.get(line.id) ?? []), expression]);
}

// aggregation_formula inverse: replace an XML 'balance' expression, else create one.
for (const line of lineRecords) {
  const shortcut = textOf(line, 'aggregation_formula');
  if (shortcut === null) continue;
  const existing = expressionsByLine.get(line.id) ?? [];
  const balance = existing.find((expression) => expression.label === 'balance');
  const replacement: Expression = {
    xmlid: null,
    label: 'balance',
    engine: 'aggregation',
    formula: shortcut.replace(/^[ \t\n]+/, ''),
    subformula: null,
    dateScope: 'strict_range',
    carryoverTarget: null,
    origin: 'aggregation_formula',
    references: references('aggregation', shortcut),
  };
  const kept = balance ? existing.filter((expression) => expression !== balance) : existing;
  expressionsByLine.set(line.id, [...kept, replacement]);
}

const levelByLine = new Map<string, number>();
for (const line of lineRecords) {
  const explicitText = textOf(line, 'hierarchy_level');
  const parent = line.parent?.model === 'account.report.line' ? line.parent : null;
  levelByLine.set(
    line.id,
    reportLineHierarchyLevel({
      parentLevel: parent ? (levelByLine.get(parent.id) ?? null) : null,
      explicit: explicitText === null || explicitText === '' ? null : Number(explicitText),
    }),
  );
}

const childLineIds = new Set(
  lineRecords.filter((line) => line.parent?.model === 'account.report.line').map((line) => line.id),
);

const lines = lineRecords.map((line) => {
  const expressions = expressionsByLine.get(line.id) ?? [];
  const parent = line.parent?.model === 'account.report.line' ? line.parent : null;
  return {
    xmlid: line.id,
    code: textOf(line, 'code') || null,
    name: translated(line, 'name'),
    hierarchyLevel: levelByLine.get(line.id) ?? 1,
    parentXmlid: parent?.id ?? null,
    sequence: sequenceByIndex.get(line.index) ?? 0,
    foldability: reportLineFoldability({
      hasChildren: childLineIds.has(line.id),
      engines: expressions.map((expression) => expression.engine),
    }),
    expressions,
  };
});

const columns = columnRecords.map((column) => ({
  xmlid: column.id,
  sequence: sequenceByIndex.get(column.index) ?? 0,
  name: translated(column, 'name'),
  expressionLabel: textOf(column, 'expression_label') ?? '',
  figureType: textOf(column, 'figure_type') ?? 'monetary',
}));

if (columns.length !== 2) throw new Error(`column count ${columns.length}`);
if (lines.length !== 132) throw new Error(`line count ${lines.length}`);
if (expressionRecords.length !== 347)
  throw new Error(`expression count ${expressionRecords.length}`);

const report = {
  xmlid: reportRecord.id,
  name: translated(reportRecord, 'name'),
  countryRef: refOf(reportRecord, 'country_id'),
  rootReportRef: refOf(reportRecord, 'root_report_id'),
  sequence: sequenceByIndex.get(reportRecord.index) ?? 0,
  allowForeignVat: evalOf(reportRecord, 'allow_foreign_vat') === 'True',
  availabilityCondition: textOf(reportRecord, 'availability_condition'),
  integerRounding: textOf(reportRecord, 'integer_rounding'),
  // Model defaults and values inherited from account.generic_tax_report.
  searchBar: false,
  loadMoreLimit: 500,
  defaultOpeningDateFilter: 'previous_return_period',
  filterMultiCompany: 'tax_units',
  filterDateRange: true,
  filterShowDraft: true,
  filterUnreconciled: false,
  filterUnfoldAll: false,
  filterPeriodComparison: true,
  filterGrowthComparison: true,
  filterJournals: false,
  filterPartner: false,
  columns,
  lines,
};

const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  xmlExpressions: expressionRecords.length,
  aggregationFormulaShortcuts: lineRecords.filter(
    (line) => textOf(line, 'aggregation_formula') !== null,
  ).length,
  expressions: lines.reduce((sum, line) => sum + line.expressions.length, 0),
  taxTagsReferences: new Set(lines.flatMap((l) => l.expressions.flatMap((e) => e.references.tags)))
    .size,
  aggregationLineReferences: new Set(
    lines.flatMap((l) => l.expressions.flatMap((e) => e.references.lineCodes)),
  ).size,
};

await Bun.write(
  outFile,
  `${JSON.stringify(
    {
      provenance: {
        module: 'l10n_fr_account',
        odooCommit: '67611077d3ee',
        source: 'data/tax_report_data.xml',
      },
      counts,
      report,
    },
    null,
    2,
  )}\n`,
);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
