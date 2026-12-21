/**
 * One-off generator for the Mexico DIOT tax report structure.
 *
 * Reads the pinned odoo-old (Odoo 20 @67611077d3ee)
 * addons/l10n_mx/data/account_report_diot.xml and emits lib/diot-bundle.json.
 * Run from the repository root:
 *
 *   ODOO_OLD=/path/to/odoo-old bun run packages/addon-l10n-mx/generate/diot-bundle.ts
 *
 * Only the declarative structure is carried: report header fields, columns,
 * the single line and its expressions (label, engine, formula, subformula).
 * The account.report engine that evaluates them is not ported.
 */
import { resolve } from 'node:path';

import { descendants, elementChildren, parseXml, textOf, type XmlElement } from './xml';

const generatorDir = import.meta.dir;
const repoRoot = resolve(generatorDir, '../../..');
const odooOld = process.env.ODOO_OLD ?? resolve(repoRoot, '../odoo-old');
const source = resolve(odooOld, 'addons/l10n_mx/data/account_report_diot.xml');
const outFile = resolve(generatorDir, '../lib/diot-bundle.json');

const document = parseXml(await Bun.file(source).text());
const records = descendants(document, 'record').filter((record) => record.attrs['model']);

interface FieldValue {
  readonly text: string | null;
  readonly eval: string | null;
  readonly ref: string | null;
  readonly records: readonly XmlElement[];
}

function fieldsOf(record: XmlElement): Map<string, FieldValue> {
  const fields = new Map<string, FieldValue>();
  for (const field of elementChildren(record, 'field')) {
    fields.set(field.attrs['name'] as string, {
      text: elementChildren(field, 'record').length === 0 ? textOf(field) || null : null,
      eval: field.attrs['eval'] ?? null,
      ref: field.attrs['ref'] ?? null,
      records: descendants(field, 'record'),
    });
  }
  return fields;
}

const byModel = (model: string): { record: XmlElement; fields: Map<string, FieldValue> }[] =>
  records
    .filter((record) => record.attrs['model'] === model)
    .map((record) => ({ record, fields: fieldsOf(record) }));

const text = (fields: Map<string, FieldValue>, name: string): string | null =>
  fields.get(name)?.text ?? null;
const evalOf = (fields: Map<string, FieldValue>, name: string): string | null =>
  fields.get(name)?.eval ?? null;

function translated(
  fields: Map<string, FieldValue>,
  name: string,
  localizedName: string,
): Record<string, string> {
  const value: Record<string, string> = {};
  const en = text(fields, name);
  const es = text(fields, localizedName);
  if (en) value['en_US'] = en;
  if (es) value['es_419'] = es;
  return value;
}

const reports = byModel('account.report');
const columns = byModel('account.report.column');
const lines = byModel('account.report.line');
const expressions = byModel('account.report.expression');

const counts = {
  reports: reports.length,
  columns: columns.length,
  lines: lines.length,
  expressions: expressions.length,
};
const expected: Record<keyof typeof counts, number> = {
  reports: 1,
  columns: 25,
  lines: 1,
  expressions: 36,
};
for (const key of Object.keys(counts) as (keyof typeof counts)[]) {
  if (counts[key] !== expected[key]) {
    throw new Error(`count drift: ${key} = ${counts[key]}, expected ${expected[key]}`);
  }
}

const reportEntry = reports[0] as (typeof reports)[number];
const reportFields = reportEntry.fields;
const reportFieldNames = [...reportFields.keys()].sort();
const expectedReportFields = [
  'availability_condition',
  'column_ids',
  'country_id',
  'default_opening_date_filter',
  'filter_date_range',
  'filter_multi_company',
  'filter_partner',
  'filter_period_comparison',
  'filter_show_draft',
  'filter_unfold_all',
  'groupby',
  'line_ids',
  'load_more_limit',
  'name',
  'name@es_419',
  'root_report_id',
].sort();
if (reportFieldNames.join(',') !== expectedReportFields.join(',')) {
  throw new Error(`unexpected report fields: ${reportFieldNames.join(', ')}`);
}

const bool = (fields: Map<string, FieldValue>, name: string): boolean =>
  evalOf(fields, name) === 'True';
const number = (fields: Map<string, FieldValue>, name: string): number =>
  Number(evalOf(fields, name));

const report = {
  xmlid: reportEntry.record.attrs['id'] as string,
  name: translated(reportFields, 'name', 'name@es_419'),
  rootReportXmlid: reportFields.get('root_report_id')?.ref ?? null,
  countryXmlid: reportFields.get('country_id')?.ref ?? null,
  groupby: text(reportFields, 'groupby'),
  filterShowDraft: bool(reportFields, 'filter_show_draft'),
  filterPeriodComparison: bool(reportFields, 'filter_period_comparison'),
  loadMoreLimit: number(reportFields, 'load_more_limit'),
  filterUnfoldAll: bool(reportFields, 'filter_unfold_all'),
  defaultOpeningDateFilter: text(reportFields, 'default_opening_date_filter'),
  filterDateRange: bool(reportFields, 'filter_date_range'),
  filterPartner: bool(reportFields, 'filter_partner'),
  filterMultiCompany: text(reportFields, 'filter_multi_company'),
  availabilityCondition: text(reportFields, 'availability_condition'),
};

const columnRows = columns.map(({ record, fields }) => ({
  xmlid: record.attrs['id'] as string,
  name: translated(fields, 'name', 'name@es_419'),
  expressionLabel: text(fields, 'expression_label'),
  sequence: Number(text(fields, 'sequence')),
}));

const expressionRows = expressions.map(({ record, fields }) => ({
  xmlid: record.attrs['id'] as string,
  label: text(fields, 'label'),
  engine: text(fields, 'engine'),
  formula: text(fields, 'formula') ?? evalOf(fields, 'formula'),
  subformula: text(fields, 'subformula'),
}));

const lineRows = lines.map(({ record, fields }) => ({
  xmlid: record.attrs['id'] as string,
  name: translated(fields, 'name', 'name@es_419'),
  hierarchyLevel: Number(text(fields, 'hierarchy_level')),
  foldability: text(fields, 'foldability'),
  expressionXmlids: (fields.get('expression_ids')?.records ?? []).map(
    (expression) => expression.attrs['id'] as string,
  ),
}));

const expressionXmlids = new Set(expressionRows.map((expression) => expression.xmlid));
for (const line of lineRows) {
  for (const xmlid of line.expressionXmlids) {
    if (!expressionXmlids.has(xmlid))
      throw new Error(`dangling expression: ${line.xmlid} -> ${xmlid}`);
  }
}

const bundle = {
  provenance: {
    module: 'l10n_mx',
    odooCommit: '67611077d3ee',
    source: 'data/account_report_diot.xml',
  },
  counts,
  report,
  columns: columnRows,
  lines: lineRows,
  expressions: expressionRows,
};

await Bun.write(outFile, `${JSON.stringify(bundle, null, 2)}\n`);
process.stdout.write(`wrote ${outFile}\n${JSON.stringify(counts, null, 2)}\n`);
