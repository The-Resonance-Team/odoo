/**
 * One-off generator for the Portugal VAT report structure (the periodic VAT declaration).
 *
 * Reads the pinned odoo-old (Odoo 20) l10n_pt report data and emits
 * lib/report.json. Run from the repository root:
 *
 *   bun run packages/addon-l10n-pt/generate/report.ts
 *
 * Set ODOO_OLD to the pinned checkout when it is not ../odoo-old next to the
 * repository root.
 *
 * Provenance (odoo-old @67611077d3ee):
 *   addons/l10n_pt/data/account_tax_report.xml (615 lines: 1 account.report,
 *   1 column, 57 lines, 41 expressions)
 *
 * The XML loader's ORM writes are out of scope; only the declarative structure
 * is captured, with every field the XML sets.
 */
import { resolve } from 'node:path';

import { elementsOf, parseXml, textOf, type XmlElement } from './xml';
import { translated, type TranslatedText } from './values';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const sourceFile = resolve(odooOld, 'addons/l10n_pt/data/account_tax_report.xml');
const outFile = resolve(generatorDir, '../lib/report.json');

interface ReportExpression {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
}

interface ReportLine {
  xmlid: string;
  name: TranslatedText;
  code: string | null;
  hierarchyLevel: number | null;
  aggregationFormula: string | null;
  expressions: ReportExpression[];
  children: ReportLine[];
}

interface ReportColumn {
  xmlid: string;
  name: TranslatedText;
  expressionLabel: string;
}

interface Report {
  xmlid: string;
  name: TranslatedText;
  rootReportXmlid: string | null;
  countryXmlid: string | null;
  allowForeignVat: boolean;
  availabilityCondition: string | null;
  columns: ReportColumn[];
  lines: ReportLine[];
}

const root = parseXml(await Bun.file(sourceFile).text());
const odoo = elementsOf(root, 'odoo')[0];
if (!odoo) throw new Error('no <odoo> root');

const fieldsOf = (record: XmlElement): Map<string, XmlElement> => {
  const fields = new Map<string, XmlElement>();
  for (const field of elementsOf(record, 'field')) {
    fields.set(field.attrs['name'] ?? '', field);
  }
  return fields;
};

const recordsIn = (field: XmlElement | undefined): XmlElement[] =>
  field ? elementsOf(field, 'record') : [];

const textField = (fields: Map<string, XmlElement>, name: string): string => {
  const field = fields.get(name);
  return field ? textOf(field) : '';
};

const refField = (fields: Map<string, XmlElement>, name: string): string | null => {
  const field = fields.get(name);
  if (!field) return null;
  const ref = field.attrs['ref'];
  if (ref) return ref;
  const text = textOf(field);
  return text === '' ? null : text;
};

const nameOf = (fields: Map<string, XmlElement>): TranslatedText =>
  translated(textField(fields, 'name'), textField(fields, 'name@pt'));

function readExpression(record: XmlElement): ReportExpression {
  const fields = fieldsOf(record);
  const xmlid = record.attrs['id'] ?? '';
  if (!xmlid) throw new Error('expression without id');
  return {
    xmlid,
    label: textField(fields, 'label'),
    engine: textField(fields, 'engine'),
    formula: textField(fields, 'formula'),
    subformula: textField(fields, 'subformula') || null,
  };
}

function readLine(record: XmlElement): ReportLine {
  const fields = fieldsOf(record);
  const xmlid = record.attrs['id'] ?? '';
  if (!xmlid) throw new Error('line without id');
  const level = textField(fields, 'hierarchy_level');
  return {
    xmlid,
    name: nameOf(fields),
    code: textField(fields, 'code') || null,
    hierarchyLevel: level === '' ? null : Number(level),
    aggregationFormula: textField(fields, 'aggregation_formula') || null,
    expressions: recordsIn(fields.get('expression_ids')).map(readExpression),
    children: recordsIn(fields.get('children_ids')).map(readLine),
  };
}

const reportRecord = elementsOf(odoo, 'record').find(
  (record) => record.attrs['model'] === 'account.report',
);
if (!reportRecord) throw new Error('no account.report record');
const reportFields = fieldsOf(reportRecord);

const report: Report = {
  xmlid: reportRecord.attrs['id'] ?? '',
  name: nameOf(reportFields),
  rootReportXmlid: refField(reportFields, 'root_report_id'),
  countryXmlid: refField(reportFields, 'country_id'),
  allowForeignVat:
    reportFields.get('allow_foreign_vat')?.attrs['eval'] === 'True' ||
    textField(reportFields, 'allow_foreign_vat') === 'True',
  availabilityCondition: textField(reportFields, 'availability_condition') || null,
  columns: recordsIn(reportFields.get('column_ids')).map((record) => {
    const fields = fieldsOf(record);
    return {
      xmlid: record.attrs['id'] ?? '',
      name: nameOf(fields),
      expressionLabel: textField(fields, 'expression_label'),
    };
  }),
  lines: recordsIn(reportFields.get('line_ids')).map(readLine),
};

const flatten = (lines: readonly ReportLine[]): ReportLine[] =>
  lines.flatMap((line) => [line, ...flatten(line.children)]);
const allLines = flatten(report.lines);
const allExpressions = allLines.flatMap((line) => line.expressions);
const lineXmlids = new Set(allLines.map((line) => line.xmlid));
const expressionXmlids = new Set(allExpressions.map((expression) => expression.xmlid));
const lineCodes = new Set(allLines.flatMap((line) => (line.code ? [line.code] : [])));

const counts = {
  reports: 1,
  columns: report.columns.length,
  lines: allLines.length,
  expressions: allExpressions.length,
  taxTagExpressions: allExpressions.filter((e) => e.engine === 'tax_tags').length,
  aggregationExpressions: allExpressions.filter((e) => e.engine === 'aggregation').length,
  subformulas: allExpressions.filter((e) => e.subformula !== null).length,
  aggregationFormulas: allLines.filter((line) => line.aggregationFormula !== null).length,
  hierarchyLevels: allLines.filter((line) => line.hierarchyLevel !== null).length,
};
const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 1,
  lines: 57,
  expressions: 41,
  taxTagExpressions: 39,
  aggregationExpressions: 2,
  subformulas: 2,
  aggregationFormulas: 6,
  hierarchyLevels: 5,
};
for (const key of Object.keys(expected) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}
if (lineXmlids.size !== allLines.length) throw new Error('duplicate line xmlid');
if (expressionXmlids.size !== allExpressions.length) throw new Error('duplicate expression xmlid');

for (const expression of allExpressions) {
  if (expression.engine === 'tax_tags' && !/^-?[A-Za-z0-9_]+$/.test(expression.formula)) {
    throw new Error(`tax_tags formula is not one tag: ${expression.xmlid} ${expression.formula}`);
  }
}
for (const line of allLines) {
  if (!line.aggregationFormula) continue;
  for (const term of line.aggregationFormula.matchAll(/([A-Za-z0-9_]+)\.balance/g)) {
    const code = term[1] as string;
    if (!lineCodes.has(code)) {
      throw new Error(`aggregation formula references unknown line code ${code} (${line.xmlid})`);
    }
  }
}

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
