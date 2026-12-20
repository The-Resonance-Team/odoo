// Italian tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) sources under addons/l10n_it:
//   data/tax_report/account_monthly_tax_report_data.xml (1 report, 2 columns,
//     21 lines, 26 expressions)
//   data/tax_report/account_withholding_report_data.xml (1 report, 1 column,
//     4 lines, 4 expressions)
//   data/tax_report/account_annual_tax_report_data.xml (1 report container)
//   data/tax_report/annual_report_sections/{va,ve,vf,vh,vj,vl}.xml (6 section
//     reports: 350 records in total)
// Every XML record is kept verbatim as a tree of fields, including translated
// name@it fields, ref=, eval= and nested one2many records, in document order.
// Data lives in report-bundle.json (generated deployment data, not linted
// source); this file is its typed surface.
import rawReportData from './report-bundle.json';

export type ItXmlValue =
  | { readonly kind: 'text'; readonly value: string }
  | { readonly kind: 'eval'; readonly value: string }
  | { readonly kind: 'ref'; readonly value: string }
  | { readonly kind: 'records'; readonly value: readonly ItXmlRecord[] };

export interface ItXmlField {
  readonly name: string;
  readonly value: ItXmlValue;
}

export interface ItXmlRecord {
  readonly xmlid: string;
  readonly model: string;
  readonly fields: readonly ItXmlField[];
}

/** The report records of l10n_it, grouped by the manifest's files. */
export interface ItTaxReportData {
  /** Monthly VAT liquidation (tax_monthly_report_vat). */
  readonly monthly: ItXmlRecord;
  /** Withholding summary (withh_tax_report_it). */
  readonly withholding: ItXmlRecord;
  /** Annual report container (tax_annual_report_vat). */
  readonly annual: ItXmlRecord;
  /** Annual sections VA, VE, VF, VH, VJ and VL, in manifest order. */
  readonly annualSections: readonly ItXmlRecord[];
}

export const IT_TAX_REPORT_DATA: ItTaxReportData = rawReportData as unknown as ItTaxReportData;
