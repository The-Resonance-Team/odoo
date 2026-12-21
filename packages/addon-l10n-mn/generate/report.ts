/**
 * One-off generator for the Mongolia VAT repayment report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee) l10n_mn data and emits
 * lib/tax-report.json:
 *
 *   ODOO_MN_DIR=/path/to/odoo-old/addons/l10n_mn bun run packages/addon-l10n-mn/generate/report.ts
 *   bun fmt packages/addon-l10n-mn
 *
 * Provenance: data/vat_report.xml and i18n/mn.po (Mongolian names).
 * The XML has 73 line elements for 71 rows and 46 expression elements for 45
 * rows: vat_report_line42 and vat_report_line52 are each declared twice and
 * vat_report_line64_balance is declared under line64 then again under line65,
 * so the later element updates the same row (records.ts).
 *
 * Modelled Odoo behavior:
 * - sequence: the XML loader auto_sequence counter (convert.py:628,
 *   661-666), one counter per file, +10 per sequenced record element in
 *   document order. The report is 10, the column 20, the lines 30..740.
 * - hierarchy_level: a stored computed field (account_report.py:424-431,
 *   468-475) only computed when the XML does not provide a value
 *   (odoo/orm/models.py:4303-4348); the XML provides it on six lines.
 * - foldability: _compute_foldability (account_report.py:490-502) over the
 *   final tree, following the l10n-vn convention of the settled state.
 * - aggregation_formula: the _inverse_aggregation_formula shortcut
 *   (account_report.py:581-582, 593-648) creates a 'balance' aggregation
 *   expression and replaces an explicit one with the same label.
 * - expression date_scope default 'strict_range' (account_report.py:664-720).
 */
import { resolve } from 'node:path';

import { odooMnDir } from './paths';
import { parsePo, poByRef } from './po';
import { loadRecords, type Rec } from './records';
import { expressionReferences, type ExpressionReferences } from './references';
import { parseXml } from './xml';

const outFile = resolve(import.meta.dir, '../lib/tax-report.json');

interface Expression {
  xmlid: string | null;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  origin: 'xml' | 'aggregation_formula';
  references: ExpressionReferences;
}

const source = await Bun.file(resolve(odooMnDir, 'data/vat_report.xml')).text();
const po = poByRef(parsePo(await Bun.file(resolve(odooMnDir, 'i18n/mn.po')).text()));
const doc = parseXml(source);
const root = doc.children.find((c) => c.tag === 'odoo') ?? doc;
const { records, parentLine, parentExpression } = loadRecords(root);

function scalar(rec: Rec, name: string): string | null {
  const field = rec.fields.get(name);
  if (!field) return null;
  if (field.evalExpr === 'False') return null;
  return field.ref ?? (field.text === '' ? null : field.text);
}

function translation(model: string, xmlid: string, english: string): string | undefined {
  const entry = po.get('model:' + model + ',name:l10n_mn.' + xmlid);
  if (!entry || !entry.msgstr) return undefined;
  if (english && entry.msgid !== english) {
    throw new Error(
      'po msgid mismatch for ' +
        xmlid +
        ': ' +
        JSON.stringify(entry.msgid) +
        ' != ' +
        JSON.stringify(english),
    );
  }
  return entry.msgstr;
}

function nameOf(rec: Rec, english: string): { en_US?: string; mn_MN?: string } {
  const mn = translation(rec.model, rec.id, english);
  return mn ? { en_US: english, mn_MN: mn } : { en_US: english };
}

const report = records.find((r) => r.model === 'account.report');
if (!report) throw new Error('no account.report record');

const columnRecs = records.filter((r) => r.model === 'account.report.column');
const lineRecs = [...records.filter((r) => r.model === 'account.report.line')].sort(
  (a, b) => a.sequence - b.sequence,
);
const expressionRecs = records.filter((r) => r.model === 'account.report.expression');
const linesById = new Map(lineRecs.map((l) => [l.id, l]));

const columns = columnRecs
  .sort((a, b) => a.sequence - b.sequence)
  .map((col) => ({
    xmlid: col.id,
    sequence: col.sequence,
    name: nameOf(col, scalar(col, 'name') ?? ''),
    expressionLabel: scalar(col, 'expression_label') ?? '',
    // AccountReportColumn.figure_type default (account_report.py:1044-1055).
    figureType: 'monetary',
  }));

function toExpression(rec: Rec): Expression {
  const engine = scalar(rec, 'engine') ?? '';
  const formula = scalar(rec, 'formula') ?? '';
  const subformula = scalar(rec, 'subformula');
  return {
    xmlid: rec.id,
    label: scalar(rec, 'label') ?? '',
    engine,
    formula,
    subformula,
    dateScope: scalar(rec, 'date_scope') ?? 'strict_range',
    carryoverTarget: scalar(rec, 'carryover_target'),
    origin: 'xml',
    references: expressionReferences(engine, formula, subformula),
  };
}

const expressionsByLine = new Map<string, Expression[]>();
for (const line of lineRecs) {
  const explicit = expressionRecs
    .filter((r) => parentExpression.get(r.id) === line.id)
    .map(toExpression);
  const shortcut = scalar(line, 'aggregation_formula');
  let expressions = explicit;
  if (shortcut !== null) {
    expressions = explicit.filter((e) => e.label !== 'balance');
    expressions.push({
      xmlid: null,
      label: 'balance',
      engine: 'aggregation',
      formula: shortcut.replace(/^[ \t\n]+/, ''),
      subformula: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
      origin: 'aggregation_formula',
      references: expressionReferences('aggregation', shortcut, null),
    });
  }
  expressionsByLine.set(line.id, expressions);
}

const childCount = new Map<string, number>();
for (const line of lineRecs) {
  const parentId = parentLine.get(line.id);
  if (parentId) childCount.set(parentId, (childCount.get(parentId) ?? 0) + 1);
}
const reportGroupby = scalar(report, 'groupby');

function foldability(line: Rec): string {
  const expressions = expressionsByLine.get(line.id) ?? [];
  const hasGroupby = Boolean(scalar(line, 'groupby') || reportGroupby);
  if ((childCount.get(line.id) ?? 0) > 0) return 'always_unfolded';
  if (
    hasGroupby &&
    expressions.every((e) => e.engine !== 'aggregation' && e.engine !== 'external')
  ) {
    return 'foldable';
  }
  if (expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')) {
    return 'never_unfolded';
  }
  return 'always_unfolded';
}

const levels = new Map<string, number>();
function levelOf(line: Rec): number {
  const known = levels.get(line.id);
  if (known !== undefined) return known;
  const explicit = scalar(line, 'hierarchy_level');
  const parentId = parentLine.get(line.id);
  const parent = parentId ? linesById.get(parentId) : undefined;
  const parentLevel = parent ? levelOf(parent) : null;
  const level =
    explicit !== null
      ? Number(explicit)
      : parentLevel === null
        ? 1
        : parentLevel + (parentLevel === 0 ? 3 : 2);
  levels.set(line.id, level);
  return level;
}

const lines = lineRecs.map((line) => ({
  xmlid: line.id,
  code: scalar(line, 'code'),
  name: nameOf(line, scalar(line, 'name') ?? ''),
  parentXmlid: parentLine.get(line.id) ?? null,
  sequence: line.sequence,
  hierarchyLevel: levelOf(line),
  foldability: foldability(line),
  groupby: scalar(line, 'groupby'),
  aggregationFormula: scalar(line, 'aggregation_formula'),
  expressions: expressionsByLine.get(line.id) ?? [],
}));

const reportName = scalar(report, 'name') ?? '';
const result = {
  xmlid: report.id,
  name: nameOf(report, reportName),
  countryRef: scalar(report, 'country_id'),
  rootReportRef: scalar(report, 'root_report_id'),
  sequence: report.sequence,
  filterMultiCompany: scalar(report, 'filter_multi_company'),
  columns,
  lines,
};

const actual = {
  reports: records.filter((r) => r.model === 'account.report').length,
  columns: columns.length,
  lines: lines.length,
  explicitExpressions: lines.reduce(
    (n, l) => n + l.expressions.filter((e) => e.origin === 'xml').length,
    0,
  ),
  generatedExpressions: lines.reduce(
    (n, l) => n + l.expressions.filter((e) => e.origin === 'aggregation_formula').length,
    0,
  ),
};
const expected: Record<keyof typeof actual, number> = {
  reports: 1,
  columns: 1,
  lines: 71,
  explicitExpressions: 45,
  generatedExpressions: 19,
};
for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
  if (actual[key] !== expected[key]) {
    throw new Error('count drift: ' + key + ' = ' + actual[key] + ', expected ' + expected[key]);
  }
}

await Bun.write(outFile, JSON.stringify(result, null, 2) + '\n');
console.warn('wrote ' + outFile + ' ' + JSON.stringify(actual));
