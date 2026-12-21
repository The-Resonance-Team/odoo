/**
 * Builds the Dutch VAT report structure from the pinned
 * odoo-old/addons/l10n_nl/data/account_tax_report_data.xml.
 *
 * The XML nests account.report.column, account.report.line and
 * account.report.expression records inside their parent's field. Odoo's loader
 * creates a record before its nested records, so document pre-order is load
 * order; `sequence` reproduces the auto_sequence counter of
 * odoo/tools/convert.py:470-475 (0, 10, 20, ... in that order, assigned only to
 * models that have a sequence field). hierarchy_level and foldability are
 * Odoo's computes (account_report.py:468-475 and :495-502) for this data.
 */
import { parseNlAggregationFormula } from '../lib/report-formula';
import { parseNlTaxTagFormula } from '../lib/tax-tag-name';
import type {
  NlReportColumn,
  NlReportCounts,
  NlReportExpression,
  NlReportLine,
  NlTaxReport,
} from '../lib/report-types';
import { fieldEval, fieldRef, fieldText, recordFields, translatedFields } from './odoo-xml';
import { childElements, elementsNamed, parseXml, type XmlElement } from './xml';

export interface ReportBundle {
  readonly counts: NlReportCounts;
  readonly report: NlTaxReport;
}

/** Models with a sequence field: account.report, account.report.column, account.report.line. */
const SEQUENCED_MODELS = new Set([
  'account.report',
  'account.report.column',
  'account.report.line',
]);

function loadOrder(record: XmlElement): XmlElement[] {
  const order = [record];
  for (const field of childElements(record, 'field')) {
    for (const child of childElements(field, 'record')) order.push(...loadOrder(child));
  }
  return order;
}

function nestedRecords(fields: Map<string, XmlElement>, name: string): XmlElement[] {
  const field = fields.get(name);
  return field ? childElements(field, 'record') : [];
}

export function buildReportBundle(source: string): ReportBundle {
  const root = parseXml(source);
  const reportRecord = elementsNamed(root, 'record').find(
    (record) => record.attrs['model'] === 'account.report',
  );
  if (!reportRecord) throw new Error('no account.report record');
  const sequences = new Map<XmlElement, number>();
  for (const [index, record] of loadOrder(reportRecord).entries()) {
    const model = record.attrs['model'] ?? '';
    sequences.set(record, SEQUENCED_MODELS.has(model) ? index * 10 : 0);
  }
  const sequenceOf = (record: XmlElement): number => sequences.get(record) ?? 0;

  const buildExpression = (record: XmlElement, order: number): NlReportExpression => {
    const fields = recordFields(record);
    return {
      xmlid: record.attrs['id'] ?? '',
      label: fieldText(fields, 'label'),
      engine: fieldText(fields, 'engine'),
      formula: fieldText(fields, 'formula'),
      order,
    };
  };

  const buildLine = (record: XmlElement, parentLevel: number | null): NlReportLine => {
    const fields = recordFields(record);
    const explicitLevel = fieldText(fields, 'hierarchy_level');
    const hierarchyLevel =
      explicitLevel !== ''
        ? Number(explicitLevel)
        : parentLevel === null
          ? 1
          : parentLevel + (parentLevel === 0 ? 3 : 2);
    const expressions = nestedRecords(fields, 'expression_ids').map(buildExpression);
    const children = nestedRecords(fields, 'children_ids').map((child) =>
      buildLine(child, hierarchyLevel),
    );
    const foldability = children.length
      ? 'always_unfolded'
      : expressions.some((expression) => ['aggregation', 'external'].includes(expression.engine))
        ? 'never_unfolded'
        : 'always_unfolded';
    return {
      xmlid: record.attrs['id'] ?? '',
      code: fieldText(fields, 'code') || null,
      name: translatedFields(fields, 'name'),
      hierarchyLevel,
      sequence: sequenceOf(record),
      foldability,
      expressions,
      children,
    };
  };

  const fields = recordFields(reportRecord);
  const columns: NlReportColumn[] = nestedRecords(fields, 'column_ids').map((record) => {
    const columnFields = recordFields(record);
    return {
      xmlid: record.attrs['id'] ?? '',
      name: translatedFields(columnFields, 'name'),
      expressionLabel: fieldText(columnFields, 'expression_label'),
      sequence: sequenceOf(record),
    };
  });
  const lines = nestedRecords(fields, 'line_ids').map((record) => buildLine(record, null));
  const countryRef = fieldRef(fields, 'country_id');
  if (countryRef !== 'base.nl') throw new Error(`unexpected report country ${countryRef ?? ''}`);

  const allLines: NlReportLine[] = [];
  const walk = (line: NlReportLine): void => {
    allLines.push(line);
    line.children.forEach(walk);
  };
  lines.forEach(walk);
  const allExpressions = allLines.flatMap((line) => line.expressions);

  const codes = new Set(allLines.map((line) => line.code).filter((code): code is string => !!code));
  for (const line of allLines) {
    for (const expression of line.expressions.filter((entry) => entry.engine === 'aggregation')) {
      for (const term of parseNlAggregationFormula(expression.formula, line.code)) {
        if (!codes.has(term.sourceLineCode)) {
          throw new Error(
            `aggregation references unknown line ${term.sourceLineCode} from ${line.code}`,
          );
        }
      }
    }
  }
  for (const expression of allExpressions.filter((entry) => entry.engine === 'tax_tags')) {
    parseNlTaxTagFormula(expression.formula);
  }

  const counts: NlReportCounts = {
    columns: columns.length,
    lines: allLines.length,
    expressions: allExpressions.length,
    taxTagExpressions: allExpressions.filter((entry) => entry.engine === 'tax_tags').length,
    aggregationExpressions: allExpressions.filter((entry) => entry.engine === 'aggregation').length,
  };
  const report: NlTaxReport = {
    xmlid: reportRecord.attrs['id'] ?? '',
    name: translatedFields(fields, 'name'),
    rootReportXmlid: fieldRef(fields, 'root_report_id') ?? '',
    countryCode: 'NL',
    allowForeignVat: fieldEval(fields, 'allow_foreign_vat') === 'True',
    availabilityCondition: fieldText(fields, 'availability_condition'),
    integerRounding: fieldText(fields, 'integer_rounding'),
    sequence: sequenceOf(reportRecord),
    columns,
    lines,
  };
  return { counts, report };
}
