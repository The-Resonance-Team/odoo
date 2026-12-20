/**
 * One-off generator for the Uruguay tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_uy/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-uy/generate/report.ts
 *
 * The XML loader semantics reproduced here:
 * - `<odoo auto_sequence="1">` gives every record of a model with a sequence
 *   field the next multiple of ten, shared across models in document order
 *   (odoo/tools/convert.py:472-478, :661-665).
 * - hierarchy_level is the XML value; parent_id is the XML nesting.
 * - foldability is _compute_foldability (account_report.py:490-502) with no
 *   groupby in this report: children => always_unfolded, else
 *   aggregation/external => never_unfolded, else always_unfolded.
 * - expression date_scope defaults to strict_range (account_report.py:694-706).
 * - references follow the model code: tax_tags formulas name a tax tag
 *   (_get_tax_tags_domain, account_account_tag.py:87-95), aggregation
 *   formulas are sums of line_code.expression_label terms
 *   (_get_aggregation_terms_details, account_report.py:969-992).
 */
import { resolve } from 'node:path';

import { attrOf, childElements, nodeText, parseXml, walk, type XmlNode } from './xml';

const odooOld = process.env.ODOO_OLD;
if (!odooOld) {
  throw new Error('set ODOO_OLD to the pinned odoo-old checkout');
}
const sourceFile = resolve(odooOld, 'addons/l10n_uy/data/account_tax_report_data.xml');
const outFile = resolve(import.meta.dir, '../lib/report-bundle.json');

const root = parseXml(await Bun.file(sourceFile).text());
const records = [...walk(root)].filter((node) => node.tag === 'record');
const xmlidOf = (record: XmlNode): string => attrOf(record, 'id') ?? '';
const modelOf = (record: XmlNode): string => attrOf(record, 'model') ?? '';
const fieldNode = (record: XmlNode, name: string): XmlNode | undefined =>
  childElements(record, 'field').find((field) => attrOf(field, 'name') === name);
const fieldText = (record: XmlNode, name: string): string =>
  fieldNode(record, name) ? nodeText(fieldNode(record, name) as XmlNode) : '';
const fieldRef = (record: XmlNode, name: string): string | null => {
  const field = fieldNode(record, name);
  return field ? (attrOf(field, 'ref') ?? nodeText(field) ?? null) : null;
};
const fieldEval = (record: XmlNode, name: string): string =>
  fieldNode(record, name)
    ? (attrOf(fieldNode(record, name) as XmlNode, 'eval') ?? fieldText(record, name))
    : '';

/** Translated text from the `name` and `name@lang` fields. */
function translatedField(record: XmlNode, name: string, lang: string): Record<string, string> {
  const out: Record<string, string> = {};
  const base = fieldText(record, name);
  const extra = fieldText(record, `${name}@${lang}`);
  if (base) out['en_US'] = base;
  if (extra) out[lang] = extra;
  return out;
}

// auto_sequence counter: every record of a model with a sequence field, in
// document order, gets the next multiple of ten.
const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);
const sequenceByRecord = new Map<XmlNode, number>();
let sequence = 0;
for (const record of records) {
  if (!SEQUENCED_MODELS.has(modelOf(record))) continue;
  sequence += 10;
  sequenceByRecord.set(record, sequence);
}

const reportRecord = records.find((record) => xmlidOf(record) === 'tax_report');
if (!reportRecord) throw new Error('missing tax_report record');

const columnRecords = childElements(fieldNode(reportRecord, 'column_ids') as XmlNode, 'record');
const lineRootRecords = childElements(fieldNode(reportRecord, 'line_ids') as XmlNode, 'record');

interface ReportLine {
  xmlid: string;
  code: string;
  name: Record<string, string>;
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  foldability: string;
  aggregationFormula: string | null;
  expressions: ReportExpression[];
}

interface ReportExpression {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  references: { tags: string[]; lineCodes: string[]; accountCodes: string[] };
}

function aggregationReferences(formula: string): string[] {
  const codes = new Set<string>();
  for (const term of formula.replace(/[\s()]/g, '').split('[-+/*]')) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    codes.add(term.split('.')[0] as string);
  }
  return [...codes];
}

function buildExpression(record: XmlNode): ReportExpression {
  const engine = fieldText(record, 'engine');
  const formula = fieldText(record, 'formula');
  const subformula = fieldText(record, 'subformula') || null;
  const references = {
    tags: [] as string[],
    lineCodes: [] as string[],
    accountCodes: [] as string[],
  };
  if (engine === 'tax_tags') references.tags = [formula.replace(/^-+/, '')];
  if (engine === 'aggregation') references.lineCodes = aggregationReferences(formula);
  return {
    xmlid: xmlidOf(record),
    label: fieldText(record, 'label'),
    engine,
    formula,
    subformula,
    dateScope: fieldText(record, 'date_scope') || 'strict_range',
    carryoverTarget: fieldText(record, 'carryover_target') || null,
    references,
  };
}

const lines: ReportLine[] = [];
function buildLine(record: XmlNode, parentXmlid: string | null): void {
  const xmlid = xmlidOf(record);
  const expressionField = fieldNode(record, 'expression_ids');
  const expressions = expressionField
    ? childElements(expressionField, 'record').map(buildExpression)
    : [];
  const childrenField = fieldNode(record, 'children_ids');
  const children = childrenField ? childElements(childrenField, 'record') : [];
  lines.push({
    xmlid,
    code: fieldText(record, 'code'),
    name: translatedField(record, 'name', 'es_419'),
    hierarchyLevel: Number.parseInt(fieldText(record, 'hierarchy_level') || '0', 10),
    parentXmlid,
    sequence: sequenceByRecord.get(record) as number,
    foldability: 'always_unfolded',
    aggregationFormula: fieldText(record, 'aggregation_formula') || null,
    expressions,
  });
  for (const child of children) buildLine(child, xmlid);
}
for (const record of lineRootRecords) buildLine(record, null);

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

const columns = columnRecords.map((record) => ({
  xmlid: xmlidOf(record),
  sequence: sequenceByRecord.get(record) as number,
  name: translatedField(record, 'name', 'es_419'),
  expressionLabel: fieldText(record, 'expression_label'),
  figureType: fieldText(record, 'figure_type') || 'monetary',
}));

const report = {
  xmlid: xmlidOf(reportRecord),
  name: translatedField(reportRecord, 'name', 'es_419'),
  countryRef: fieldRef(reportRecord, 'country_id'),
  rootReportRef: fieldRef(reportRecord, 'root_report_id'),
  allowForeignVat: fieldEval(reportRecord, 'allow_foreign_vat') === 'True',
  availabilityCondition: fieldText(reportRecord, 'availability_condition') || null,
  sequence: sequenceByRecord.get(reportRecord) as number,
  columns,
  lines,
};

const expressions = lines.flatMap((line) => line.expressions);
const counts = {
  reports: 1,
  columns: columns.length,
  lines: lines.length,
  expressions: expressions.length,
};
const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 1,
  lines: 26,
  expressions: 20,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const lineCodes = new Set(lines.map((line) => line.code));
for (const expression of expressions) {
  for (const code of expression.references.lineCodes) {
    if (!lineCodes.has(code)) throw new Error(`dangling aggregation line code: ${code}`);
  }
}

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
process.stdout.write(
  `tax tag references: ${JSON.stringify([...new Set(expressions.flatMap((e) => e.references.tags))].sort())}\n`,
);
