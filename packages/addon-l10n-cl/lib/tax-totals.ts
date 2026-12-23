// Pure port of the Chile tax-totals decisions.
//
// Source: odoo-old/addons/l10n_cl/models/account_move.py:164-179 and :285-286
// (Odoo 20 @ 67611077d3ee).
import { roundCurrency } from '@odoo/pkg-currency';
import {
  excludeTaxGroupsFromTaxTotalsSummary,
  floatRepr,
  type TaxTotalsSummary,
} from '@odoo/pkg-tax';

/**
 * `_l10n_cl_get_invoice_totals_for_report` (account_move.py:164-179): when the
 * document shows SII lines, the tax groups whose `l10n_cl_sii_code` is 14
 * (VAT) are removed from the totals grid. The summary is returned unchanged
 * otherwise. `siiCodeByTaxGroupId` maps account.tax.group ids to their SII
 * code (null when unset).
 */
export function invoiceTotalsForReport(input: {
  readonly includeSii: boolean;
  readonly taxTotals: TaxTotalsSummary;
  readonly siiCodeByTaxGroupId: ReadonlyMap<number, number | null>;
}): TaxTotalsSummary {
  if (!input.includeSii) return input.taxTotals;
  const ids = new Set<number>();
  for (const subtotal of input.taxTotals.subtotals) {
    for (const group of subtotal.taxGroups) {
      if (input.siiCodeByTaxGroupId.get(group.id) === 14) ids.add(group.id);
    }
  }
  if (ids.size === 0) return input.taxTotals;
  return excludeTaxGroupsFromTaxTotalsSummary(input.taxTotals, [...ids]);
}

/**
 * `_float_repr_float_round` (account_move.py:285-286): Odoo's
 * `float_repr(float_round(value, decimal_places), decimal_places)`. The rounding
 * is Odoo's half-up float_round, then the digits use Python's `%.*f`.
 */
export function floatReprFloatRound(value: number, decimalPlaces: number): string {
  return floatRepr(roundCurrency(value, 10 ** -decimalPlaces), decimalPlaces);
}
