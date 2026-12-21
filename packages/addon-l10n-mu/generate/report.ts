/**
 * Builder for the Mauritius VAT3 report structure (data/tax_report-mu.xml).
 *
 * The report is a direct child of account.generic_tax_report. Values the XML
 * does not set are Odoo's effective values, not database defaults:
 *   - the option filters compute from the root report through
 *     _compute_report_option_filter (account_report.py:240-253): the root
 *     sets filter_multi_company 'tax_units' and default_opening_date_filter
 *     'previous_return_period' (account/data/account_reports_data.xml:6-10),
 *     the other booleans use the compute's own defaults (date range, show
 *     draft, period and growth comparison true; unfold all, journals,
 *     partner, unreconciled false);
 *   - hierarchy_level is stored readonly=False (account_report.py:424-431):
 *     an explicit XML value wins, otherwise _compute_hierarchy_level
 *     (account_report.py:468-475) derives parent + 3 under a level-0 parent,
 *     parent + 2 otherwise, and 1 without a parent;
 *   - foldability is _compute_foldability (account_report.py:489-502):
 *     children => always_unfolded, else any aggregation/external expression
 *     => never_unfolded, else always_unfolded (no line has a groupby).
 */
import { translated, type TranslatedText } from './values';
import { walkRecords, type XmlRecord } from './xml';

export interface ReportReferences {
  readonly tags: string[];
  readonly lineCodes: string[];
  readonly accountCodes: string[];
}

export interface ReportExpressionBundle {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: ReportReferences;
}

export interface ReportLineBundle {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: TranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: string;
  readonly expressions: ReportExpressionBundle[];
}

export interface ReportColumnBundle {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface TaxReportBundle {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly searchBar: boolean;
  readonly loadMoreLimit: number;
  readonly defaultOpeningDateFilter: string;
  readonly filterDateRange: boolean;
  readonly filterUnfoldAll: boolean;
  readonly filterGrowthComparison: boolean;
  readonly filterPeriodComparison: boolean;
  readonly filterJournals: boolean;
  readonly filterPartner: boolean;
  readonly filterShowDraft: boolean;
  readonly filterUnreconciled: boolean;
  readonly filterMultiCompany: string;
  readonly columns: ReportColumnBundle[];
  readonly lines: ReportLineBundle[];
}

/** Value of a self-closing XML field: its ref xmlid, its eval literal, or empty. */
function value(record: XmlRecord, name: string): string {
  return record.fields[name] ?? '';
}

/** Odoo _get_tax_tags_domain (account_account_tag.py:87-95): lstrip('-') only. */
function taxTagReferences(formula: string): string[] {
  return [formula.replace(/^-+/, '')];
}

/** Odoo _get_aggregation_terms_details (account_report.py:972-995). */
function aggregationLineCodes(formula: string): string[] {
  const codes: string[] = [];
  const terms = formula.replace(/[\s()]/g, '').split(/[-+/*]/);
  for (const term of terms) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const [lineCode] = term.split('.');
    if (lineCode && !codes.includes(lineCode)) codes.push(lineCode);
  }
  return codes;
}

function expressionOf(record: XmlRecord): ReportExpressionBundle {
  const engine = value(record, 'engine');
  const formula = value(record, 'formula');
  // The one eval="False" subformula is Odoo's boolean false, i.e. unset; text
  // subformulas (editable;rounding=2, if_other_expr_below(...)) stay verbatim.
  const subformula = record.fields['subformula'];
  return {
    xmlid: record.xmlid,
    label: value(record, 'label'),
    engine,
    formula,
    subformula: subformula === 'False' ? null : (subformula ?? null),
    dateScope: value(record, 'date_scope') || 'strict_range',
    carryoverTarget: record.fields['carryover_target'] ?? null,
    references: {
      tags: engine === 'tax_tags' ? taxTagReferences(formula) : [],
      lineCodes: engine === 'aggregation' ? aggregationLineCodes(formula) : [],
      accountCodes: [],
    },
  };
}

function lineOf(
  record: XmlRecord,
  parentLevel: number | null,
  rootXmlid: string,
): ReportLineBundle[] {
  const expressions = (record.children['expression_ids'] ?? []).map(expressionOf);
  const children = record.children['children_ids'] ?? [];
  const explicit = record.fields['hierarchy_level'];
  const hierarchyLevel =
    explicit !== undefined
      ? Number(explicit)
      : parentLevel === null
        ? 1
        : parentLevel + (parentLevel === 0 ? 3 : 2);
  const foldability = children.length
    ? 'always_unfolded'
    : expressions.some((e) => e.engine === 'aggregation' || e.engine === 'external')
      ? 'never_unfolded'
      : 'always_unfolded';
  const line: ReportLineBundle = {
    xmlid: record.xmlid,
    code: record.fields['code'] ?? null,
    name: translated(value(record, 'name')),
    hierarchyLevel,
    parentXmlid: record.parentXmlid === rootXmlid ? null : record.parentXmlid,
    sequence: record.sequence,
    foldability,
    expressions,
  };
  return [line, ...children.flatMap((child) => lineOf(child, hierarchyLevel, rootXmlid))];
}

export function buildTaxReport(xml: string): TaxReportBundle {
  const records = walkRecords(xml);
  const reportRecord = records.find((r) => r.model === 'account.report');
  if (!reportRecord) throw new Error('no account.report record in the report XML');
  const columns = (reportRecord.children['column_ids'] ?? []).map((c) => ({
    xmlid: c.xmlid,
    sequence: c.sequence,
    name: translated(value(c, 'name')),
    expressionLabel: value(c, 'expression_label'),
    figureType: value(c, 'figure_type') || 'monetary',
  }));
  const lines = (reportRecord.children['line_ids'] ?? []).flatMap((l) =>
    lineOf(l, null, reportRecord.xmlid),
  );
  return {
    xmlid: reportRecord.xmlid,
    name: translated(value(reportRecord, 'name')),
    countryRef: value(reportRecord, 'country_id'),
    rootReportRef: value(reportRecord, 'root_report_id'),
    sequence: reportRecord.sequence,
    allowForeignVat: ['True', '1'].includes(value(reportRecord, 'allow_foreign_vat')),
    availabilityCondition: value(reportRecord, 'availability_condition'),
    searchBar: false,
    loadMoreLimit: 500,
    defaultOpeningDateFilter: 'previous_return_period',
    filterDateRange: true,
    filterUnfoldAll: false,
    filterGrowthComparison: true,
    filterPeriodComparison: true,
    filterJournals: false,
    filterPartner: false,
    filterShowDraft: true,
    filterUnreconciled: false,
    filterMultiCompany: 'tax_units',
    columns,
    lines,
  };
}

export interface ReportCounts {
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagsExpressions: number;
  readonly aggregationExpressions: number;
  readonly externalExpressions: number;
  readonly tagReferences: number;
  readonly lineCodeReferences: number;
}

export function countReport(report: TaxReportBundle): ReportCounts {
  const expressions = report.lines.flatMap((l) => l.expressions);
  return {
    columns: report.columns.length,
    lines: report.lines.length,
    expressions: expressions.length,
    taxTagsExpressions: expressions.filter((e) => e.engine === 'tax_tags').length,
    aggregationExpressions: expressions.filter((e) => e.engine === 'aggregation').length,
    externalExpressions: expressions.filter((e) => e.engine === 'external').length,
    tagReferences: expressions.reduce((n, e) => n + e.references.tags.length, 0),
    lineCodeReferences: expressions.reduce((n, e) => n + e.references.lineCodes.length, 0),
  };
}
