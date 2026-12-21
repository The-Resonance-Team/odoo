// One account.report.expression and its constructors.
// Source: odoo-old/addons/l10n_ch/data/account_tax_report_data.xml.

/** One account.report.expression: its engine and verbatim formula. */
export interface ChReportExpression {
  readonly label: 'balance';
  readonly engine: 'tax_tags' | 'aggregation';
  readonly formula: string;
  /** Only the two result lines set it: if_above(CHF(0)). */
  readonly subformula?: string;
}

/** A tax_tags expression on the balance label. */
export const tags = (formula: string): ChReportExpression => ({
  label: 'balance',
  engine: 'tax_tags',
  formula,
});

/** An aggregation expression on the balance label. */
export const aggregation = (formula: string, subformula?: string): ChReportExpression => ({
  label: 'balance',
  engine: 'aggregation',
  formula,
  ...(subformula ? { subformula } : {}),
});
