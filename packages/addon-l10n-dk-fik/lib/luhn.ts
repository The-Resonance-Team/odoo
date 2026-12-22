// The Luhn check digit used by the FIK payment reference.
//
// Source: python-stdnum `luhn.calc_check_digit`, called from
// l10n_dk_fik/models/account_move.py:25 (Odoo 20 @ 67611077d3ee). Expected
// values are the account test vectors in
// odoo-old/addons/account/tests/test_structured_reference.py:53-63.

/**
 * `luhn.calc_check_digit`: the mod-10 check digit for a digits-only payload.
 * The rightmost payload digit is doubled (the check digit has weight one),
 * then the complement of the weighted sum modulo 10 is returned.
 */
export function luhnCheckDigit(payload: string): string {
  let sum = 0;
  let double = true;
  for (let index = payload.length - 1; index >= 0; index -= 1) {
    let digit = Number(payload[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
    double = !double;
  }
  return String((10 - (sum % 10)) % 10);
}
