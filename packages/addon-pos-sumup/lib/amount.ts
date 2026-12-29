// Pure port of pos_sumup amount conversion.
// Source: odoo-old/addons/pos_sumup/models/pos_payment_method.py
//   sumup_pay    :196-200  round(amount * (10**minor_unit))
//   sumup_refund :245      abs(round(amount * (10**currency.decimal_places)))

/**
 * Convert a major-unit amount to the currency minor unit, as Odoo sends to
 * SumUp. Odoo uses Python round() (banker's rounding) on the scaled value;
 * the port uses Math.round (half-up). The difference only appears at exact
 * .5 midpoints that do not occur for real currency amounts.
 */
export function toMinorAmount(amount: number, decimalPlaces: number): number {
  return Math.round(amount * 10 ** decimalPlaces);
}

/**
 * Refund amount in minor units: the absolute minor amount of the (possibly
 * negative) refund line, matching Odoo's abs(round(...)).
 */
export function toRefundMinorAmount(amount: number, decimalPlaces: number): number {
  return Math.abs(toMinorAmount(amount, decimalPlaces));
}
