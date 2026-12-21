/**
 * One-off generator for the Kazakhstan Form 300.00 tax report structure.
 *
 * Reads the pinned odoo-old l10n_kz tax_report.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   L10N_KZ_ODOO_DIR=... bun run packages/addon-l10n-kz/generate/report.ts
 *
 * The XML is the only account.report data of the addon (no views, no other
 * report file). Values Odoo computes from the XML are reproduced here:
 * - hierarchy_level: explicit XML value, else _compute_hierarchy_level
 *   (addons/account/models/account_report.py:468-475): parent level +3 when the
 *   parent is a title (level 0), +2 otherwise, roots level 1.
 * - foldability: _compute_foldability (:490-502) with no groupby configured:
 *   children => always_unfolded, else aggregation/external => never_unfolded,
 *   else always_unfolded.
 * - sequence: the source root <odoo> has no auto_sequence, so the loader leaves
 *   every sequence unset (odoo/tools/convert.py:628, :661-665) and the ORM
 *   default 0 applies. Recorded as null.
 * - date_scope: ORM default strict_range; figure_type on columns: ORM default
 *   monetary.
 */
import { resolve } from 'node:path';

import { aggregationTerms, taxTagName } from '../lib/formula';
import { translated } from './values';
import { parseXml, type XmlNode } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const l10nDir = process.env['L10N_KZ_ODOO_DIR'] ?? resolve(repoRoot, '../odoo-old/addons/l10n_kz');
const outFile = resolve(generatorDir, '../lib/report-bundle.json');

const fieldsOf = (record: XmlNode): XmlNode[] =>
  record.children.filter((child) => child.tag === 'field');

const fieldNode = (record: XmlNode, name: string): XmlNode | undefined =>
  fieldsOf(record).find((field) => field.attrs['name'] === name);

const fieldText = (record: XmlNode, name: string): string | undefined => {
  const field = fieldNode(record, name);
  return field ? field.text : undefined;
};

const fieldAttr = (record: XmlNode, name: string, attr: string): string | undefined =>
  fieldNode(record, name)?.attrs[attr];

const childRecords = (record: XmlNode, name: string): XmlNode[] =>
  fieldNode(record, name)?.children.filter((child) => child.tag === 'record') ?? [];

const textOr = (value: string | undefined, fallback: string): string => value ?? fallback;

interface ReportExpression {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  figureType: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  references: { tags: string[]; lineCodes: string[]; accountCodes: string[] };
}

function referencesOf(engine: string, formula: string): ReportExpression['references'] {
  if (engine === 'tax_tags') {
    return { tags: [taxTagName(formula)], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    return { tags: [], lineCodes: [...aggregationTerms(formula).keys()], accountCodes: [] };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
}

function expressionOf(record: XmlNode): ReportExpression {
  const engine = textOr(fieldText(record, 'engine'), '');
  const formula = textOr(fieldText(record, 'formula'), '');
  return {
    xmlid: record.attrs['id'] ?? '',
    label: textOr(fieldText(record, 'label'), ''),
    engine,
    formula,
    subformula: fieldText(record, 'subformula') ?? null,
    figureType: fieldText(record, 'figure_type') ?? null,
    dateScope: textOr(fieldText(record, 'date_scope'), 'strict_range'),
    carryoverTarget: fieldText(record, 'carryover_target') ?? null,
    references: referencesOf(engine, formula),
  };
}

interface ReportLine {
  xmlid: string;
  /** null when the XML has no code field; the ORM stores NULL, so several
   *  title lines share it without violating unique(report_id, code). */
  code: string | null;
  name: ReturnType<typeof translated>;
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: null;
  foldability: string;
  expressions: ReportExpression[];
}

const source = parseXml(await Bun.file(resolve(l10nDir, 'data/tax_report.xml')).text());
const odoo = source.children.find((child) => child.tag === 'odoo');
if (!odoo) throw new Error('no <odoo> root');
const reportRecord = odoo.children.find(
  (child) => child.tag === 'record' && child.attrs['model'] === 'account.report',
);
if (!reportRecord) throw new Error('no account.report record');

const columns = childRecords(reportRecord, 'column_ids').map((record) => ({
  xmlid: record.attrs['id'] ?? '',
  name: translated(fieldText(record, 'name') ?? '', fieldText(record, 'name@ru') ?? ''),
  expressionLabel: textOr(fieldText(record, 'expression_label'), ''),
  figureType: textOr(fieldText(record, 'figure_type'), 'monetary'),
  sequence: null,
}));

const lines: ReportLine[] = [];
function walkLine(record: XmlNode, parent: ReportLine | null): void {
  const explicitLevel = fieldText(record, 'hierarchy_level');
  const hierarchyLevel =
    explicitLevel !== undefined
      ? Number(explicitLevel)
      : parent
        ? parent.hierarchyLevel + (parent.hierarchyLevel === 0 ? 3 : 2)
        : 1;
  const line: ReportLine = {
    xmlid: record.attrs['id'] ?? '',
    code: fieldText(record, 'code') ?? null,
    name: translated(fieldText(record, 'name') ?? '', fieldText(record, 'name@ru') ?? ''),
    hierarchyLevel,
    parentXmlid: parent?.xmlid ?? null,
    sequence: null,
    foldability: '',
    expressions: childRecords(record, 'expression_ids').map(expressionOf),
  };
  lines.push(line);
  for (const child of childRecords(record, 'children_ids')) walkLine(child, line);
}
for (const record of childRecords(reportRecord, 'line_ids')) walkLine(record, null);

const parents = new Set(lines.flatMap((line) => (line.parentXmlid ? [line.parentXmlid] : [])));
for (const line of lines) {
  const aggregates = line.expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  line.foldability = parents.has(line.xmlid)
    ? 'always_unfolded'
    : aggregates
      ? 'never_unfolded'
      : 'always_unfolded';
}

const report = {
  xmlid: reportRecord.attrs['id'] ?? '',
  name: translated(fieldText(reportRecord, 'name') ?? '', fieldText(reportRecord, 'name@ru') ?? ''),
  rootReportRef: fieldAttr(reportRecord, 'root_report_id', 'ref') ?? null,
  countryRef: fieldAttr(reportRecord, 'country_id', 'ref') ?? null,
  allowForeignVat: fieldAttr(reportRecord, 'allow_foreign_vat', 'eval') === 'True',
  availabilityCondition: textOr(fieldText(reportRecord, 'availability_condition'), ''),
  sequence: null,
  columns,
  lines,
};

const expressionCount = lines.reduce((sum, line) => sum + line.expressions.length, 0);
const uniqueExpressionXmlids = new Set(
  lines.flatMap((line) => line.expressions.map((expression) => expression.xmlid)),
).size;
const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  expressions: expressionCount,
  uniqueExpressionXmlids,
};
const expected = {
  reports: 1,
  columns: 2,
  lines: 55,
  expressions: 59,
  uniqueExpressionXmlids: 58,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
