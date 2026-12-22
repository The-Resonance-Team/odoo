/**
 * The US tax-report zero-line override of
 * _prepare_base_line_tax_repartition_grouping_key
 * (models/account_tax.py:88-98).
 */

/** The tax values the override reads. */
export interface UsZeroTaxLineTax {
  readonly countryCode: string | null;
  /** res.company.chart_template of the tax company. */
  readonly chartTemplate: string | null;
  readonly exemptParentId: bigint | null;
  readonly nontaxableParentId: bigint | null;
}

/**
 * Odoo keeps a $0 tax line for the US report when the tax country is US and
 * the company chart is 'us', or the tax is an exempt/nontaxable child
 * (account_tax.py:92-96). The many2ones are truthy when set.
 */
export function keepsZeroTaxLine(tax: UsZeroTaxLineTax): boolean {
  return (
    tax.countryCode === 'US' &&
    (tax.chartTemplate === 'us' || tax.exemptParentId !== null || tax.nontaxableParentId !== null)
  );
}

/**
 * The key fragment Odoo merges into the grouping key: `__keep_zero_line`
 * true when the line is kept, otherwise no extra key.
 */
export function zeroTaxLineGroupingKey(
  tax: UsZeroTaxLineTax,
): { readonly __keep_zero_line: true } | Record<string, never> {
  return keepsZeroTaxLine(tax) ? { __keep_zero_line: true } : {};
}
