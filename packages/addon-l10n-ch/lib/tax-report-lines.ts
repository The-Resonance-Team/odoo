// Turnover and other-movement lines of the l10n_ch tax report.
// Source: odoo-old/addons/l10n_ch/data/account_tax_report_data.xml.
// The XML nests the three top-level sections under the tax_report record;
// parentXmlid is null for them because that record is the report, not a line.
import { tags, type ChReportExpression } from './tax-report-expression';

/** A report line before the header joins it into CH_TAX_REPORT. */
export interface ChTaxReportLineData {
  readonly xmlid: string;
  readonly code: string | null;
  readonly parentXmlid: string | null;
  readonly hierarchyLevel: number | null;
  readonly aggregationFormula?: string;
  readonly expression?: ChReportExpression;
}

/** I. TURNOVER (account_tax_report_line_chiffre_af and its children). */
export const TURNOVER_LINES: readonly ChTaxReportLineData[] = [
  { xmlid: 'account_tax_report_line_chiffre_af', code: null, parentXmlid: null, hierarchyLevel: 0 },
  {
    xmlid: 'account_tax_report_line_chtax_200',
    code: 'tax_ch_200',
    parentXmlid: 'account_tax_report_line_chiffre_af',
    hierarchyLevel: null,
    aggregationFormula:
      'tax_ch_302a.balance + tax_ch_303a.balance + tax_ch_312a.balance + tax_ch_313a.balance + tax_ch_342a.balance + tax_ch_343a.balance + tax_ch_205.balance + tax_ch_289.balance',
  },
  {
    xmlid: 'account_tax_report_line_chtax_205',
    code: 'tax_ch_205',
    parentXmlid: 'account_tax_report_line_chiffre_af',
    hierarchyLevel: null,
    expression: tags('205'),
  },
  {
    // The XML record id says 220_289 but the line only represents box 220.
    xmlid: 'account_tax_report_line_chtax_220_289',
    code: 'tax_ch_220',
    parentXmlid: 'account_tax_report_line_chiffre_af',
    hierarchyLevel: null,
    expression: tags('-220'),
  },
  {
    xmlid: 'account_tax_report_line_chtax_221',
    code: 'tax_ch_221',
    parentXmlid: 'account_tax_report_line_chiffre_af',
    hierarchyLevel: null,
    expression: tags('-221'),
  },
  {
    xmlid: 'account_tax_report_line_chtax_225',
    code: 'tax_ch_225',
    parentXmlid: 'account_tax_report_line_chiffre_af',
    hierarchyLevel: null,
    expression: tags('225'),
  },
  {
    xmlid: 'account_tax_report_line_chtax_230',
    code: 'tax_ch_230',
    parentXmlid: 'account_tax_report_line_chiffre_af',
    hierarchyLevel: null,
    expression: tags('-230'),
  },
  {
    xmlid: 'account_tax_report_line_chtax_235',
    code: 'tax_ch_235',
    parentXmlid: 'account_tax_report_line_chiffre_af',
    hierarchyLevel: null,
    expression: tags('235'),
  },
  {
    xmlid: 'account_tax_report_line_chtax_280',
    code: 'tax_ch_280',
    parentXmlid: 'account_tax_report_line_chiffre_af',
    hierarchyLevel: null,
    expression: tags('280'),
  },
  {
    xmlid: 'account_tax_report_line_chtax_289',
    code: 'tax_ch_289',
    parentXmlid: 'account_tax_report_line_chiffre_af',
    hierarchyLevel: null,
    aggregationFormula:
      'tax_ch_220.balance + tax_ch_221.balance + tax_ch_225.balance + tax_ch_230.balance + tax_ch_235.balance + tax_ch_280.balance',
  },
  {
    xmlid: 'account_tax_report_line_chtax_299',
    code: null,
    parentXmlid: 'account_tax_report_line_chiffre_af',
    hierarchyLevel: null,
    aggregationFormula: 'tax_ch_200.balance - tax_ch_289.balance',
  },
];

/** Other movements (account_tax_report_line_chtax_autres_mouv and its children). */
export const OTHER_MOVEMENT_LINES: readonly ChTaxReportLineData[] = [
  {
    xmlid: 'account_tax_report_line_chtax_autres_mouv',
    code: null,
    parentXmlid: null,
    hierarchyLevel: 0,
    aggregationFormula: 'tax_ch_900.balance + tax_ch_910.balance',
  },
  {
    xmlid: 'account_tax_report_line_chtax_900',
    code: 'tax_ch_900',
    parentXmlid: 'account_tax_report_line_chtax_autres_mouv',
    hierarchyLevel: null,
    expression: tags('-900'),
  },
  {
    xmlid: 'account_tax_report_line_chtax_910',
    code: 'tax_ch_910',
    parentXmlid: 'account_tax_report_line_chtax_autres_mouv',
    hierarchyLevel: null,
    expression: tags('-910'),
  },
];
