// Pure port of the SInvoice tax breakdown of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
//   _l10n_vn_edi_add_tax_breakdowns :619-639
// (Odoo 20 @ 67611077d3ee).
// `_prepare_invoice_aggregated_taxes` (addon-account) groups the tax details;
// this function maps the already grouped values to the SInvoice entries.

export interface TaxBreakdownGroup {
  /** The grouping key value: `tax.amount or -2`. */
  readonly taxPercentage: number;
  readonly baseAmountCurrency: number;
  readonly taxAmountCurrency: number;
}

export interface TaxBreakdown {
  taxPercentage: number;
  taxableAmount: number;
  taxAmount: number;
  taxableAmountPos: boolean;
  taxAmountPos: boolean;
}

/**
 * _l10n_vn_edi_add_tax_breakdowns (account_move.py:619-639): one entry per tax
 * percentage. Only a customer invoice (`out_invoice`) marks the amounts as
 * positive; an adjustment invoice is considered negative.
 */
export function taxBreakdowns(
  groups: readonly TaxBreakdownGroup[],
  moveType: string,
): TaxBreakdown[] {
  const positive = moveType === 'out_invoice';
  return groups.map((group) => ({
    taxPercentage: group.taxPercentage,
    taxableAmount: group.baseAmountCurrency,
    taxAmount: group.taxAmountCurrency,
    taxableAmountPos: positive,
    taxAmountPos: positive,
  }));
}
