// Oman VAT Return report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_om/data/tax_report.xml: one account.report, 2
// account.report.column, 27 account.report.line and 28
// account.report.expression records, nested in document order. Data lives in
// report.json (generated deployment data, not linted source); this file is its
// typed surface and its derived views.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (odoo/tools/convert.py:473, :628, :661-666), so the
// report is 10, the columns 20-30 and the lines 40-300 in depth-first document
// order. `hierarchyLevel` is Odoo's stored value: the seven section lines set
// 0 in the XML, and their 20 children compute to 3 (_compute_hierarchy_level,
// account_report.py:467-475).
import type { OmTranslatedText } from './bundle';
import rawReport from './report.json';

export interface OmReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
}

export interface OmReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: OmTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly expressions: readonly OmReportExpression[];
}

export interface OmReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: OmTranslatedText;
  readonly expressionLabel: string;
  /** Odoo default 'monetary': the XML sets no figure_type. */
  readonly figureType: string;
}

export interface OmTaxReport {
  readonly xmlid: string;
  readonly name: OmTranslatedText;
  readonly rootReportRef: string | null;
  readonly countryRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly OmReportColumn[];
  readonly lines: readonly OmReportLine[];
}

export const OM_TAX_REPORT: OmTaxReport = rawReport as OmTaxReport;

export interface OmReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

/**
 * What a verbatim formula reads, following the Odoo model code:
 *
 * - tax_tags: _get_tax_tags_domain searches ('name', '=', formula.lstrip('-'))
 *   (addons/account/models/account_account_tag.py:87-95), so only leading
 *   minuses are stripped.
 * - aggregation: _get_aggregation_terms_details removes whitespace and
 *   parentheses, splits on [-+/*], drops numeric terms and splits each
 *   'line_code.total_name' term (addons/account/models/account_report.py:969-995).
 * - text and external are literal strings, so they read nothing.
 *
 * account_codes is not represented in the OM report, so its prefix grammar
 * (ACCOUNT_CODES_ENGINE_TERM_REGEX, account_report.py:28-35) is not ported.
 */
export function omReportExpressionReferences(
  expression: Pick<OmReportExpression, 'engine' | 'formula'>,
): OmReportReferences {
  if (expression.engine === 'tax_tags') {
    return {
      tags: [expression.formula.replace(/^-+/, '')],
      lineCodes: [],
      accountCodes: [],
    };
  }
  if (expression.engine === 'aggregation') {
    const lineCodes = expression.formula
      .replace(/[\s()]/g, '')
      .split(/[-+/*]/)
      .filter((term) => term !== '' && !/^([0-9]*[.])?[0-9]*$/.test(term))
      // Hard formulas such as sum_children have no line_code.total_name
      // term; none occur in this report.
      .filter((term) => term.includes('.'))
      .map((term) => term.split('.')[0]);
    return { tags: [], lineCodes: [...new Set(lineCodes)], accountCodes: [] };
  }
  return { tags: [], lineCodes: [], accountCodes: [] };
}

export type OmReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface OmReportExpressionView extends OmReportExpression {
  readonly references: OmReportReferences;
}

export interface OmReportLineView extends OmReportLine {
  readonly foldability: OmReportFoldability;
  readonly expressions: readonly OmReportExpressionView[];
}

/**
 * _compute_foldability (addons/account/models/account_report.py:490-502) for
 * this report: a line with children is always_unfolded; otherwise a line with
 * an aggregation or external expression is never_unfolded; otherwise
 * always_unfolded. The 'foldable' branch needs a groupby, and the XML sets no
 * groupby on any line or on the report, so it is unreachable here and not
 * modelled.
 */
export function omReportLineViews(
  report: OmTaxReport = OM_TAX_REPORT,
): readonly OmReportLineView[] {
  const parents = new Set(
    report.lines.flatMap((line) => (line.parentXmlid === null ? [] : [line.parentXmlid])),
  );
  return report.lines.map((line) => ({
    ...line,
    foldability: parents.has(line.xmlid)
      ? 'always_unfolded'
      : line.expressions.some(
            (expression) => expression.engine === 'aggregation' || expression.engine === 'external',
          )
        ? 'never_unfolded'
        : 'always_unfolded',
    expressions: line.expressions.map((expression) => ({
      ...expression,
      references: omReportExpressionReferences(expression),
    })),
  }));
}

/**
 * Unique tax tag names read by the report's tax_tags expressions, sorted.
 * _get_matching_tags searches them by name and country
 * (addons/account/models/account_report.py:1000-1005).
 */
export function omReportTaxTagNames(report: OmTaxReport = OM_TAX_REPORT): readonly string[] {
  const tags = new Set(
    report.lines.flatMap((line) =>
      line.expressions.flatMap((expression) => omReportExpressionReferences(expression).tags),
    ),
  );
  return [...tags].sort();
}
