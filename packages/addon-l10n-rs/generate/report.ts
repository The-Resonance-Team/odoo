/**
 * VAT report structure of l10n_rs, read from data/account_tax_report_data.xml.
 *
 * The XML sets no sequence: values follow Odoo's XML-loader auto_sequence
 * counter (odoo/tools/convert.py:473, :662-666), which increments per record of
 * a model that has a sequence field. The report is 10, its one column 20 and
 * the lines 30, 40, ... in depth-first document order; account.report.expression
 * has no sequence field.
 *
 * hierarchy_level is a stored compute with readonly=False
 * (account_report.py:424-428, :468-475): an explicit XML value wins, otherwise
 * a root is 1 and a child is parent + 3 when the parent is 0, else parent + 2.
 * foldability is a stored compute (account_report.py:441-449, :490-502):
 * a line with children is always_unfolded, else a line with an
 * aggregation/external expression is never_unfolded, else always_unfolded.
 */
import {
  fieldEval,
  fieldOf,
  fieldRef,
  fieldText,
  parseXml,
  recordChildren,
  recordsOf,
  type XmlNode,
} from './xml';
import { textPair, type TextPair } from './values';

export interface ReportReferences {
  tags: readonly string[];
  lineCodes: readonly string[];
  accountCodes: readonly string[];
}

export interface ReportExpression {
  xmlid: string;
  label: string;
  engine: string;
  formula: string;
  subformula: string | null;
  dateScope: string;
  carryoverTarget: string | null;
  references: ReportReferences;
}

export interface ReportLine {
  xmlid: string;
  code: string | null;
  name: TextPair;
  hierarchyLevel: number;
  parentXmlid: string | null;
  sequence: number;
  foldability: string;
  expressions: readonly ReportExpression[];
}

export interface ReportColumn {
  xmlid: string;
  sequence: number;
  name: TextPair;
  expressionLabel: string;
  figureType: string;
}

export interface TaxReport {
  xmlid: string;
  name: TextPair;
  countryRef: string;
  rootReportRef: string;
  allowForeignVat: boolean;
  availabilityCondition: string;
  sequence: number;
  columns: readonly ReportColumn[];
  lines: readonly ReportLine[];
}

/**
 * Line codes read by an aggregation formula: _get_aggregation_terms_details
 * (account_report.py:969-995) removes whitespace and parentheses, splits on
 * [-+/*], skips numeric terms and keeps the code before each '.'.
 */
export function aggregationLineCodes(formula: string): readonly string[] {
  const out: string[] = [];
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const code = term.split('.')[0] ?? '';
    if (code && !out.includes(code)) out.push(code);
  }
  return out;
}

/** Tag name read by a tax_tags formula: _get_tax_tags_domain lstrips '-'. */
export function taxTagNameOf(formula: string): string {
  return formula.replace(/^-+/, '');
}

function referencesOf(engine: string, formula: string): ReportReferences {
  if (engine === 'tax_tags') {
    return { tags: [taxTagNameOf(formula)], lineCodes: [], accountCodes: [] };
  }
  if (engine === 'aggregation') {
    return { tags: [], lineCodes: aggregationLineCodes(formula), accountCodes: [] };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
}

function pairField(record: XmlNode, name: string): TextPair {
  return textPair(fieldText(record, name) ?? '', fieldText(record, `${name}@sr@latin`) ?? '');
}

function buildExpression(record: XmlNode): ReportExpression {
  const engine = fieldText(record, 'engine') ?? '';
  const formula = fieldText(record, 'formula') ?? '';
  return {
    xmlid: record.attrs.id ?? '',
    label: fieldText(record, 'label') ?? '',
    engine,
    formula,
    subformula: fieldText(record, 'subformula'),
    dateScope: fieldText(record, 'date_scope') ?? 'strict_range',
    carryoverTarget: fieldText(record, 'carryover_target'),
    references: referencesOf(engine, formula),
  };
}

export function buildReport(xml: string): TaxReport {
  const document = parseXml(xml);
  const report = recordsOf(document, 'account.report')[0];
  if (!report) throw new Error('no account.report record in the RS tax report XML');

  const columns: ReportColumn[] = recordChildren(fieldOf(report, 'column_ids')).map(
    (record, index) => ({
      xmlid: record.attrs.id ?? '',
      sequence: 20 + index * 10,
      name: pairField(record, 'name'),
      expressionLabel: fieldText(record, 'expression_label') ?? '',
      // figure_type is required with default 'monetary'; the XML never sets it.
      figureType: fieldText(record, 'figure_type') ?? 'monetary',
    }),
  );

  const lines: ReportLine[] = [];
  let nextSequence = 30;
  const walk = (record: XmlNode, parentXmlid: string | null, parentLevel: number | null): void => {
    const xmlid = record.attrs.id ?? '';
    const explicitLevel = fieldText(record, 'hierarchy_level');
    const hierarchyLevel =
      explicitLevel !== null
        ? Number(explicitLevel)
        : parentLevel === null
          ? 1
          : parentLevel + (parentLevel === 0 ? 3 : 2);
    const line: ReportLine = {
      xmlid,
      code: fieldText(record, 'code'),
      name: pairField(record, 'name'),
      hierarchyLevel,
      parentXmlid,
      sequence: nextSequence,
      foldability: '',
      expressions: recordChildren(fieldOf(record, 'expression_ids')).map(buildExpression),
    };
    nextSequence += 10;
    lines.push(line);
    for (const child of recordChildren(fieldOf(record, 'children_ids'))) {
      walk(child, xmlid, hierarchyLevel);
    }
  };
  for (const record of recordChildren(fieldOf(report, 'line_ids'))) walk(record, null, null);

  const parentXmlids = new Set(
    lines.flatMap((line) => (line.parentXmlid ? [line.parentXmlid] : [])),
  );
  for (const line of lines) {
    line.foldability = parentXmlids.has(line.xmlid)
      ? 'always_unfolded'
      : line.expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')
        ? 'never_unfolded'
        : 'always_unfolded';
  }

  return {
    xmlid: report.attrs.id ?? '',
    name: pairField(report, 'name'),
    countryRef: fieldRef(report, 'country_id') ?? '',
    rootReportRef: fieldRef(report, 'root_report_id') ?? '',
    allowForeignVat: fieldEval(report, 'allow_foreign_vat') ?? false,
    availabilityCondition: fieldText(report, 'availability_condition') ?? 'always',
    sequence: 10,
    columns,
    lines,
  };
}
