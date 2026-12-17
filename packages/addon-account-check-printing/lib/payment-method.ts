// Pure port of account_check_printing/account.payment.method.
//
// Source: odoo-old/addons/account_check_printing/models/account_payment_method.py
// (Odoo 20 @ 67611077d3ee). Odoo merges this entry into the base method map.

export interface PaymentMethodInformation {
  readonly mode: 'multi';
  readonly type: readonly string[];
}

/**
 * `_get_payment_method_information` (:10-14): check printing is a multi
 * method usable on bank journals. The caller merges it with the base map.
 */
export function getPaymentMethodInformation(): Readonly<Record<string, PaymentMethodInformation>> {
  return { check_printing: { mode: 'multi', type: ['bank'] } };
}
