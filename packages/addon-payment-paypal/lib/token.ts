// Pure port of payment_paypal/models/payment_token.py (Odoo 20 @
// 67611077d3ee). The record and its display-name machinery stay with the
// caller; this is the padding decision only.

/**
 * `_build_display_name`: only card tokens keep the caller's padding; PayPal
 * wallet token details are not card digits and must not be padded.
 */
export function getDisplayNamePadding(input: {
  readonly providerCode: string;
  readonly paymentMethodCode: string;
  readonly shouldPad: boolean;
}): boolean {
  if (input.providerCode !== 'paypal' || input.paymentMethodCode === 'card') {
    return input.shouldPad;
  }
  return false;
}
