// Kenya tax-report structures: VAT return and withholding (WH) report.
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee:
//   addons/l10n_ke/data/account_tax_report_data.xml (1 report, 2 columns,
//     26 lines, 38 expressions)
//   addons/l10n_ke/data/account_wh_tax_report_data.xml (1 report, 1 column,
//     6 lines, 4 expressions)
// Data lives in report-bundle.json (generated deployment data, not linted
// source); this file is its typed surface. Formulas are verbatim XML text.
// Odoo's XML-loader sequence assignment and the report engine are not
// modelled; sequence is absent from the XML and no engine consumes these rows.
import rawReport from './report-bundle.json';

export interface KeReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in these reports. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Null when the XML does not set one (Odoo default strict_range). */
  readonly dateScope: string | null;
  readonly carryoverTarget: string | null;
}

export interface KeReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: string;
  readonly hierarchyLevel: number | null;
  /** Set for lines nested under a parent's children_ids. */
  readonly parentXmlid: string | null;
  readonly aggregationFormula: string | null;
  readonly expressions: readonly KeReportExpression[];
}

export interface KeReportColumn {
  readonly xmlid: string;
  readonly name: string;
  readonly expressionLabel: string;
}

export interface KeTaxReport {
  readonly xmlid: string;
  readonly name: string;
  readonly rootReportRef: string | null;
  readonly countryRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly columns: readonly KeReportColumn[];
  readonly lines: readonly KeReportLine[];
}

export interface KeReportCounts {
  readonly vatColumns: number;
  readonly vatLines: number;
  readonly vatExpressions: number;
  readonly withholdingColumns: number;
  readonly withholdingLines: number;
  readonly withholdingExpressions: number;
}

export interface KeReportProvenance {
  readonly module: string;
  readonly odooCommit: string;
  readonly sources: readonly string[];
}

interface KeRawReportBundle {
  readonly provenance: KeReportProvenance;
  readonly counts: KeReportCounts;
  readonly vat: KeTaxReport;
  readonly withholding: KeTaxReport;
}

const bundle = rawReport as unknown as KeRawReportBundle;

export const KE_REPORT_PROVENANCE: KeReportProvenance = bundle.provenance;
export const KE_REPORT_COUNTS: KeReportCounts = bundle.counts;
/** The VAT return: account.report tax_report_ke (26 boxes). */
export const KE_VAT_REPORT: KeTaxReport = bundle.vat;
/** The withholding VAT report: account.report wh_tax_report_ke. */
export const KE_WH_REPORT: KeTaxReport = bundle.withholding;
