// Sri Lanka VAT-001 and WHT-001 tax report structure (generated once; never reads
// odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_lk/data/form_vat001.xml (1206 lines) and form_wht001.xml
// (556 lines): for VAT 1 account.report, 6 account.report.column, 57
// account.report.line and 146 account.report.expression records; for WHT
// 1 report, 4 columns, 21 lines and 76 expressions. Data lives in
// report-bundle.json (generated deployment data, not linted source); this
// file is its typed surface.
//
// The XML sets no sequence except the report's own (VAT 10, WHT 20):
// `sequence` reproduces Odoo's XML loader auto_sequence counter (odoo/tools/
// convert.py:473, :628, :662-666), which starts at 0 and adds 10 for every
// record of a model having a sequence field (account.report,
// account.report.line, account.report.column) that does not set it
// explicitly. The counter is per top-level record, so VAT columns are
// 10-60 and lines start at 70; WHT columns are 10-40 and lines start at 50.
//
// `foldability` is the XML value when set (VAT R3 is 'foldable'), otherwise
// _compute_foldability for this data (account_report.py:490-502):
// children => always_unfolded, else an aggregation/external expression =>
// never_unfolded, else always_unfolded.
//
// `references` records what each verbatim formula reads: tax_tags formulas
// name a tax tag, with the optional leading '-' removed
// (_get_tax_tags_domain uses formula.lstrip('-'), account_account_tag.py);
// aggregation formulas are
// sums of line_code.expression_label terms (_get_aggregation_terms_details,
// account_report.py:972-995); account_codes formulas would name account code
// prefixes (none in these files). Text and external formulas are literal
// strings, so they record no references.
import type { LkTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type LkReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface LkReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface LkReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: text, tax_tags, aggregation or external in these reports. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  readonly references: LkReportReferences;
}

export interface LkReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: LkTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: LkReportFoldability;
  readonly expressions: readonly LkReportExpression[];
}

export interface LkReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: LkTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface LkTaxReport {
  readonly xmlid: string;
  readonly name: LkTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly columns: readonly LkReportColumn[];
  readonly lines: readonly LkReportLine[];
}

interface LkReportBundle {
  readonly vatReport: LkTaxReport;
  readonly whtReport: LkTaxReport;
}

const bundle = rawReport as unknown as LkReportBundle;

/** VAT Return Form VAT-001 (l10n_lk.data form_vat001.xml). */
export const LK_VAT_REPORT: LkTaxReport = bundle.vatReport;
/** WHT/AIT Return Form WHT-001 (l10n_lk.data form_wht001.xml). */
export const LK_WHT_REPORT: LkTaxReport = bundle.whtReport;
