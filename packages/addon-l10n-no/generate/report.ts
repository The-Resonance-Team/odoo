/**
 * One-off generator for the Norway tax report structure.
 *
 * Reads odoo-old l10n_no/data/account_tax_report_data.xml and emits
 * lib/report-bundle.json. Run from the repository root after bundle.ts:
 *
 *   ODOO_OLD_PATH=/path/to/odoo-old bun run packages/addon-l10n-no/generate/report.ts
 *
 * Sequence numbers reproduce Odoo's XML-loader auto_sequence counter
 * (odoo/tools/convert.py:472-475, :661-665): one counter per document,
 * incremented by 10 for every record whose model has a sequence field, in
 * conversion order (the report first, then its nested one2many records in
 * document order). account.report.expression has no sequence field, so it
 * does not consume the counter.
 */
import { resolve } from 'node:path';

import { childrenNamed, parseXml, textOf, type XmlElement } from './xml';

const odooOld = process.env.ODOO_OLD_PATH ?? resolve(import.meta.dir, '../../../../odoo-old');
const xmlFile = resolve(odooOld, 'addons/l10n_no/data/account_tax_report_data.xml');
const outFile = resolve(import.meta.dir, '../lib/report-bundle.json');

interface TranslatedText {
  en_US?: string;
  nb_NO?: string;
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

interface ReportLine {
  xmlid: string;
  code: string | null;
  name: TranslatedText;
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  expressions: ReportExpression[];
}

const doc = parseXml(await Bun.file(xmlFile).text());
const odoo = childrenNamed(doc, 'odoo')[0] as XmlElement;
if (odoo.attrs['auto_sequence'] !== '1') {
  throw new Error('expected auto_sequence="1" on the odoo root');
}
const reportRecord = childrenNamed(odoo, 'record')[0] as XmlElement;

const fieldsOf = (record: XmlElement): XmlElement[] => childrenNamed(record, 'field');
const fieldElement = (record: XmlElement, name: string): XmlElement | undefined =>
  fieldsOf(record).find((field) => field.attrs['name'] === name);
const fieldText = (record: XmlElement, name: string): string | null => {
  const field = fieldElement(record, name);
  return field ? textOf(field) : null;
};
const fieldRecords = (record: XmlElement, name: string): XmlElement[] => {
  const field = fieldElement(record, name);
  return field ? childrenNamed(field, 'record') : [];
};

function translated(record: XmlElement, name: string): TranslatedText {
  const value: TranslatedText = {};
  const source = fieldText(record, name);
  const norwegian = fieldText(record, `${name}@nb_NO`);
  if (source) value.en_US = source;
  if (norwegian) value.nb_NO = norwegian;
  return value;
}

// Only models with a sequence field consume the auto_sequence counter
// (odoo/tools/convert.py:472-475); account.report.expression has none.
const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);
const sequenceByXmlid = new Map<string, number>();
let sequenceCounter = 0;
function assignSequences(record: XmlElement): void {
  const xmlid = record.attrs['id'];
  if (!xmlid) throw new Error('record without id');
  if (SEQUENCED_MODELS.has(record.attrs['model'] ?? '')) {
    sequenceCounter += 10;
    sequenceByXmlid.set(xmlid, sequenceCounter);
  }
  for (const field of fieldsOf(record)) {
    for (const child of childrenNamed(field, 'record')) assignSequences(child);
  }
}
assignSequences(reportRecord);

function referencesOf(engine: string, formula: string): ReportExpression['references'] {
  const references: ReportExpression['references'] = { tags: [], lineCodes: [], accountCodes: [] };
  if (engine === 'tax_tags') {
    const tag = formula.replace(/^-+/, '').trim();
    if (tag) references.tags.push(tag);
  } else if (engine === 'aggregation') {
    const terms = formula
      .replace(/[\s()]/g, '')
      .split(/[-+/*]/)
      .filter(Boolean);
    for (const term of terms) {
      const code = term.split('.')[0];
      if (code && !references.lineCodes.includes(code)) references.lineCodes.push(code);
    }
  } else if (engine === 'account_codes') {
    references.accountCodes.push(formula.trim());
  }
  return references;
}

function parseExpressions(record: XmlElement): ReportExpression[] {
  return fieldRecords(record, 'expression_ids').map((expression) => {
    const xmlid = expression.attrs['id'] as string;
    const engine = fieldText(expression, 'engine') as string;
    const formula = fieldText(expression, 'formula') as string;
    return {
      xmlid,
      label: fieldText(expression, 'label') as string,
      engine,
      formula,
      subformula: fieldText(expression, 'subformula'),
      dateScope: fieldText(expression, 'date_scope') ?? 'strict_range',
      carryoverTarget: fieldText(expression, 'carryover_target'),
      references: referencesOf(engine, formula),
    };
  });
}

const flatLines: ReportLine[] = [];
function parseLine(record: XmlElement, parentXmlid: string | null): void {
  const xmlid = record.attrs['id'] as string;
  const children = fieldRecords(record, 'children_ids');
  const expressions = parseExpressions(record);
  const hasAggregation = expressions.some(
    (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
  );
  flatLines.push({
    xmlid,
    code: fieldText(record, 'code'),
    name: translated(record, 'name'),
    hierarchyLevel: Number(fieldText(record, 'hierarchy_level') ?? '0'),
    parentXmlid,
    sequence: sequenceByXmlid.get(xmlid) as number,
    foldability:
      children.length > 0
        ? 'always_unfolded'
        : hasAggregation
          ? 'never_unfolded'
          : 'always_unfolded',
    expressions,
  });
  for (const child of children) parseLine(child, xmlid);
}
for (const line of fieldRecords(reportRecord, 'line_ids')) parseLine(line, null);

const columns = fieldRecords(reportRecord, 'column_ids').map((column) => ({
  xmlid: column.attrs['id'] as string,
  sequence: sequenceByXmlid.get(column.attrs['id'] as string) as number,
  name: translated(column, 'name'),
  expressionLabel: fieldText(column, 'expression_label') as string,
  figureType: fieldText(column, 'figure_type') ?? 'monetary',
}));

const rootReportField = fieldElement(reportRecord, 'root_report_id') as XmlElement;
const countryField = fieldElement(reportRecord, 'country_id') as XmlElement;
const allowForeignVatField = fieldElement(reportRecord, 'allow_foreign_vat');
const report = {
  xmlid: reportRecord.attrs['id'] as string,
  name: translated(reportRecord, 'name'),
  countryRef: countryField.attrs['ref'] as string,
  rootReportRef: rootReportField.attrs['ref'] as string,
  allowForeignVat: allowForeignVatField?.attrs['eval'] === 'True',
  availabilityCondition: fieldText(reportRecord, 'availability_condition'),
  sequence: sequenceByXmlid.get(reportRecord.attrs['id'] as string) as number,
  columns,
  lines: flatLines,
};

const expressionCount = flatLines.reduce((count, line) => count + line.expressions.length, 0);
const taxTagsCount = flatLines.reduce(
  (count, line) =>
    count + line.expressions.filter((expression) => expression.engine === 'tax_tags').length,
  0,
);
if (columns.length !== 1) throw new Error(`expected 1 column, got ${columns.length}`);
if (flatLines.length !== 48) throw new Error(`expected 48 lines, got ${flatLines.length}`);
if (expressionCount !== 40) throw new Error(`expected 40 expressions, got ${expressionCount}`);
if (taxTagsCount !== 39) throw new Error(`expected 39 tax_tags expressions, got ${taxTagsCount}`);
if (flatLines.filter((line) => line.parentXmlid === null).length !== 8) {
  throw new Error('expected 8 top-level report lines');
}

await Bun.write(outFile, `${JSON.stringify(report, null, 2)}\n`);
console.warn(
  `wrote ${outFile}: 1 report, ${columns.length} column, ${flatLines.length} lines, ` +
    `${expressionCount} expressions (${taxTagsCount} tax_tags)`,
);
