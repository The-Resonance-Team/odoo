/**
 * One-off generator for the l10n_fr_account tax report structure.
 *
 * Reads the pinned Odoo 20 source and emits lib/tax-report-bundle.json. Run
 * from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-fr-account/generate/tax-report.ts
 *
 * ODOO_OLD defaults to ../odoo-old next to the repository root.
 *
 * The XML is loaded by Odoo's convert.py: nested <record> elements under a
 * relational field are created after their parent, with the field's
 * inverse_name pointing back (convert.py:400-500), and auto_sequence assigns
 * 10, 20, ... to every record of a model that has a sequence field
 * (convert.py:473, :628-666). Foldability and hierarchy levels follow
 * account_report.py:468-502. The generator asserts its expected counts and
 * fails loudly on drift.
 */
import { resolve } from 'node:path';

import type {
  FrReportColumn,
  FrReportExpression,
  FrReportFoldability,
  FrReportLabel,
  FrReportLine,
  FrReportReferences,
  FrTaxReport,
} from '../lib/tax-report-types';
import { parseXml, type XmlElement } from './xml';

const repoRoot = resolve(import.meta.dir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const source = resolve(odooOld, 'addons/l10n_fr_account/data/tax_report_data.xml');
const outFile = resolve(import.meta.dir, '../lib/tax-report-bundle.json');

interface XmlField {
  readonly name: string;
  readonly text: string;
  readonly attrs: Readonly<Record<string, string>>;
  readonly records: readonly XmlElement[];
}

function fieldsOf(record: XmlElement): XmlField[] {
  return record.children
    .filter((child) => child.tag === 'field')
    .map((field) => ({
      name: field.attrs.name ?? '',
      text: field.text,
      attrs: field.attrs,
      records: field.children.filter((child) => child.tag === 'record'),
    }));
}

function textField(fields: readonly XmlField[], name: string): string | null {
  const field = fields.find((candidate) => candidate.name === name);
  if (!field || field.text === '') return null;
  return field.text;
}

function refField(fields: readonly XmlField[], name: string): string {
  const field = fields.find((candidate) => candidate.name === name);
  if (!field?.attrs.ref) throw new Error(`missing ref field ${name}`);
  return field.attrs.ref;
}

function evalField(fields: readonly XmlField[], name: string): unknown {
  const field = fields.find((candidate) => candidate.name === name);
  if (!field) return null;
  if (field.attrs.eval === 'True') return true;
  if (field.attrs.eval === 'False') return false;
  if (field.attrs.eval) return field.attrs.eval;
  return field.text === '' ? null : field.text;
}

function labelOf(fields: readonly XmlField[]): FrReportLabel {
  const en = textField(fields, 'name') ?? '';
  const fr = textField(fields, 'name@fr');
  return fr === null ? { en_US: en } : { en_US: en, fr_FR: fr };
}

function uniquePush(target: string[], values: ReadonlySet<string>): void {
  for (const value of values) if (!target.includes(value)) target.push(value);
}

const NUMERIC_TERM = /^([0-9]*[.])?[0-9]*$/;

/** `_get_aggregation_terms_details` (account_report.py:969-995). */
function aggregationLineCodes(formula: string, subformula: string | null): string[] {
  const codes = new Set<string>();
  const terms = formula
    .replace(/[\s()]/g, '')
    .split(/[-+/*]/)
    .filter((term) => term !== '' && !NUMERIC_TERM.test(term));
  for (const term of terms) codes.add(term.split('.')[0]!);
  const condition = /^if_other_expr_(above|below)\((?<line>.+)\.(?<label>.+),.+\)$/.exec(
    subformula ?? '',
  );
  if (condition?.groups?.line) codes.add(condition.groups.line);
  return [...codes];
}

function referencesOf(
  engine: string,
  formula: string,
  subformula: string | null,
): FrReportReferences {
  const references: { tags: string[]; lineCodes: string[]; accountCodes: string[] } = {
    tags: [],
    lineCodes: [],
    accountCodes: [],
  };
  if (engine === 'tax_tags') {
    const tag = formula.replace(/^-+/, '');
    if (tag) references.tags.push(tag);
  } else if (engine === 'aggregation') {
    uniquePush(references.lineCodes, new Set(aggregationLineCodes(formula, subformula)));
  }
  return references;
}

interface MutableLine {
  xmlid: string;
  parentXmlid: string | null;
  code: string | null;
  name: FrReportLabel;
  hierarchyLevel: number | null;
  sequence: number;
  foldability: FrReportFoldability | null;
  aggregationFormula: string | null;
  expressions: FrReportExpression[];
  sourceLine: number;
}

const document = parseXml(await Bun.file(source).text());
const reportRecord = document.children.find(
  (child) => child.tag === 'record' && child.attrs.model === 'account.report',
);
if (!reportRecord) throw new Error('no account.report record in the tax report data');

let sequence = 0;
const nextSequence = (): number => {
  sequence += 10;
  return sequence;
};

const columns: FrReportColumn[] = [];
const lines: MutableLine[] = [];
const lineByXmlid = new Map<string, MutableLine>();
let xmlExpressions = 0;

function walk(record: XmlElement, parentLineXmlid: string | null): void {
  const model = record.attrs.model ?? '';
  const xmlid = record.attrs.id ?? '';
  const fields = fieldsOf(record);
  if (model === 'account.report.column') {
    columns.push({
      xmlid,
      sequence: nextSequence(),
      name: labelOf(fields),
      expressionLabel: textField(fields, 'expression_label') ?? '',
      sourceLine: record.line,
    });
  } else if (model === 'account.report.line') {
    const explicitLevel = textField(fields, 'hierarchy_level');
    const line: MutableLine = {
      xmlid,
      parentXmlid: parentLineXmlid,
      code: textField(fields, 'code'),
      name: labelOf(fields),
      hierarchyLevel: explicitLevel === null ? null : Number(explicitLevel),
      sequence: nextSequence(),
      foldability: null,
      aggregationFormula: textField(fields, 'aggregation_formula'),
      expressions: [],
      sourceLine: record.line,
    };
    lines.push(line);
    lineByXmlid.set(xmlid, line);
  } else if (model === 'account.report.expression') {
    if (!parentLineXmlid) throw new Error(`expression ${xmlid} outside a line`);
    const engine = textField(fields, 'engine') ?? '';
    const formula = textField(fields, 'formula') ?? '';
    const rawSubformula = evalField(fields, 'subformula');
    const subformula = typeof rawSubformula === 'string' ? rawSubformula : null;
    lineByXmlid.get(parentLineXmlid)!.expressions.push({
      xmlid,
      origin: 'xml',
      label: textField(fields, 'label') ?? '',
      engine,
      formula,
      subformula,
      dateScope: textField(fields, 'date_scope') ?? 'strict_range',
      carryoverTarget: textField(fields, 'carryover_target'),
      references: referencesOf(engine, formula, subformula),
      sourceLine: record.line,
    });
    xmlExpressions += 1;
  }
  for (const field of fields) {
    if (!['column_ids', 'line_ids', 'children_ids', 'expression_ids'].includes(field.name))
      continue;
    for (const child of field.records) walk(child, model === 'account.report.line' ? xmlid : null);
  }
}

const reportFields = fieldsOf(reportRecord);
const reportHeader: Omit<FrTaxReport, 'columns' | 'lines'> = {
  xmlid: reportRecord.attrs.id ?? '',
  name: labelOf(reportFields),
  countryRef: refField(reportFields, 'country_id'),
  rootReportRef: refField(reportFields, 'root_report_id'),
  sequence: nextSequence(),
  allowForeignVat: evalField(reportFields, 'allow_foreign_vat') === true,
  availabilityCondition: textField(reportFields, 'availability_condition') ?? '',
  integerRounding: textField(reportFields, 'integer_rounding') ?? '',
};
for (const field of reportFields) {
  if (field.name !== 'column_ids' && field.name !== 'line_ids') continue;
  for (const child of field.records) walk(child, null);
}

for (const line of lines) {
  if (line.hierarchyLevel === null) {
    const parent = line.parentXmlid ? lineByXmlid.get(line.parentXmlid) : undefined;
    line.hierarchyLevel = parent
      ? parent.hierarchyLevel! + (parent.hierarchyLevel === 0 ? 3 : 2)
      : 1;
  }
  if (line.aggregationFormula) {
    line.expressions.push({
      xmlid: null,
      origin: 'aggregation_formula',
      label: 'balance',
      engine: 'aggregation',
      formula: line.aggregationFormula,
      subformula: null,
      dateScope: 'strict_range',
      carryoverTarget: null,
      references: referencesOf('aggregation', line.aggregationFormula, null),
      sourceLine: line.sourceLine,
    });
  }
  const hasChildren = lines.some((candidate) => candidate.parentXmlid === line.xmlid);
  if (hasChildren) line.foldability = 'always_unfolded';
  else if (
    line.expressions.some((expression) => ['aggregation', 'external'].includes(expression.engine))
  ) {
    line.foldability = 'never_unfolded';
  } else line.foldability = 'always_unfolded';
}

const report: FrTaxReport = {
  xmlid: reportHeader.xmlid,
  name: reportHeader.name,
  countryRef: reportHeader.countryRef,
  rootReportRef: reportHeader.rootReportRef,
  sequence: reportHeader.sequence,
  allowForeignVat: reportHeader.allowForeignVat,
  availabilityCondition: reportHeader.availabilityCondition,
  integerRounding: reportHeader.integerRounding,
  columns,
  lines: lines as unknown as FrReportLine[],
};

const shortcutExpressions = lines.reduce(
  (total, line) =>
    total + line.expressions.filter((e) => e.origin === 'aggregation_formula').length,
  0,
);
if (columns.length !== 2) throw new Error(`expected 2 columns, got ${columns.length}`);
if (lines.length !== 132) throw new Error(`expected 132 lines, got ${lines.length}`);
if (xmlExpressions !== 347) throw new Error(`expected 347 expressions, got ${xmlExpressions}`);

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
const tagNames = new Set(
  report.lines.flatMap((line) => line.expressions.flatMap((e) => e.references.tags)),
);
const lineCodeSet = new Set(
  report.lines.map((line) => line.code).filter((code): code is string => code !== null),
);
process.stdout.write(
  `${JSON.stringify(
    {
      columns: columns.length,
      lines: lines.length,
      xmlExpressions,
      shortcutExpressions,
      taxTagNames: tagNames.size,
      lineCodes: lineCodeSet.size,
      firstLineSequence: report.lines[0]?.sequence,
      lastLineSequence: report.lines.at(-1)?.sequence,
    },
    null,
    2,
  )}\n`,
);
