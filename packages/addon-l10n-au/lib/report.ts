// Australia BAS tax report structures (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_au/data/bas_{a,c,d,f,g,u,v,w,x,y}.xml: 10 account.report rows,
// 10 account.report.column, 520 account.report.line and 478
// account.report.expression records (193 tax_tags, 225 aggregation, 6
// account_codes, 12 domain, 42 external). Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// Every XML root sets auto_sequence="1", so `sequence` reproduces Odoo's XML
// loader counter (odoo/tools/convert.py:620-666), restarted per file: each
// BAS report is 10, its column 20, then lines and expressions in document
// order by tens. `hierarchyLevel` is the explicit XML value. `foldability`
// reproduces _compute_foldability (account_report.py:490-502): children =>
// always_unfolded, else aggregation/external => never_unfolded, else
// always_unfolded. Formulas are whitespace-normalized but otherwise verbatim,
// signs included.
import rawReport from './report-bundle.json';

/** account.report.line.foldability for this data. */
export type AuReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a report expression's formula reads. */
export interface AuReportReferences {
  /** Tax tag names read by a tax_tags formula (sign stripped). */
  readonly taxTags: readonly string[];
  /** Report line codes of the same BAS report read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Aggregation line codes that belong to another BAS report (none today). */
  readonly foreignLineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (sign stripped). */
  readonly accountCodes: readonly string[];
}

/** One account.report.expression row. */
export interface AuReportExpression {
  readonly xmlid: string;
  /** Owning line; every expression of these reports is nested under a line. */
  readonly lineXmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation, account_codes, domain or external. */
  readonly engine: string;
  /** Whitespace-normalized XML formula, sign included. */
  readonly formula: string;
  /** The if_above(...)/editable guard, when the XML sets one. */
  readonly subformula: string | null;
  readonly sequence: number;
  readonly references: AuReportReferences;
}

/** One account.report.line row with its nested expressions. */
export interface AuReportLine {
  readonly xmlid: string;
  /** Null when the XML does not code the line (aggregation-only lines). */
  readonly code: string | null;
  readonly name: { readonly en_US?: string };
  readonly hierarchyLevel: number;
  readonly sequence: number;
  readonly parentXmlid: string | null;
  readonly foldability: AuReportFoldability;
  readonly childXmlids: readonly string[];
  readonly expressions: readonly AuReportExpression[];
}

/** One account.report.column row. */
export interface AuReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: { readonly en_US?: string };
  readonly expressionLabel: string;
}

/** One BAS account.report header row. */
export interface AuReportHeader {
  readonly xmlid: string;
  readonly name: { readonly en_US?: string };
  readonly rootReportXmlid: string | null;
  readonly countryXmlid: string | null;
  readonly filterMultiCompany: string | null;
  readonly allowForeignVat: boolean | null;
  readonly defaultOpeningDateFilter: string | null;
  readonly onlyTaxExigible: boolean | null;
  readonly sequence: number;
}

/** One complete BAS report file: header, columns, lines and expressions. */
export interface AuBasReport extends AuReportHeader {
  readonly columns: readonly AuReportColumn[];
  readonly lines: readonly AuReportLine[];
  readonly expressions: readonly AuReportExpression[];
}

/** Record totals the generator asserts against the pinned XML. */
export interface AuReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagExpressions: number;
  readonly aggregationExpressions: number;
  readonly accountCodesExpressions: number;
  readonly domainExpressions: number;
  readonly externalExpressions: number;
}

/** The whole AU BAS report structure. */
export interface AuTaxReportBundle {
  readonly provenance: Record<string, unknown>;
  readonly counts: AuReportCounts;
  readonly reports: readonly AuBasReport[];
}

export const AU_TAX_REPORTS: AuTaxReportBundle = rawReport as unknown as AuTaxReportBundle;

/** A BAS report by its xmlid (l10n_au_bas_a ... l10n_au_bas_y). */
export function auReportByXmlid(
  xmlid: string,
  bundle: AuTaxReportBundle = AU_TAX_REPORTS,
): AuBasReport | undefined {
  return bundle.reports.find((report) => report.xmlid === xmlid);
}

/** A line of one report by its report code (only coded lines are findable). */
export function auReportLineByCode(report: AuBasReport, code: string): AuReportLine | undefined {
  return report.lines.find((line) => line.code === code);
}

/** An expression of one report by its xmlid. */
export function auReportExpression(
  report: AuBasReport,
  xmlid: string,
): AuReportExpression | undefined {
  return report.expressions.find((expression) => expression.xmlid === xmlid);
}

/** Every tax tag name one report's formulas read, first-seen order. */
export function auReportTaxTagNames(report: AuBasReport): readonly string[] {
  const names: string[] = [];
  for (const expression of report.expressions) {
    for (const name of expression.references.taxTags) {
      if (!names.includes(name)) names.push(name);
    }
  }
  return names;
}

/** Every tax tag name any BAS report reads, first-seen report order. */
export function auAllReportTaxTagNames(
  bundle: AuTaxReportBundle = AU_TAX_REPORTS,
): readonly string[] {
  const names: string[] = [];
  for (const report of bundle.reports) {
    for (const name of auReportTaxTagNames(report)) {
      if (!names.includes(name)) names.push(name);
    }
  }
  return names;
}

/** Every same-report line code one report's aggregation formulas read. */
export function auReportAggregationLineCodes(report: AuBasReport): readonly string[] {
  const codes: string[] = [];
  for (const expression of report.expressions) {
    for (const code of expression.references.lineCodes) {
      if (!codes.includes(code)) codes.push(code);
    }
  }
  return codes;
}

/** Every account code prefix one report's account_codes formulas read. */
export function auReportAccountCodePrefixes(report: AuBasReport): readonly string[] {
  const codes: string[] = [];
  for (const expression of report.expressions) {
    for (const code of expression.references.accountCodes) {
      if (!codes.includes(code)) codes.push(code);
    }
  }
  return codes;
}
