// account_payment_custom/models/account_payment_method.py
// (Odoo 20 @ 67611077d3ee), _get_payment_method_information (:9-13).

/** One value of account.payment.method's information map. */
export interface PaymentMethodInformation {
  /** How many payment method lines the method may have, e.g. 'unique'. */
  readonly mode: string;
  /** Journal types the method applies to. */
  readonly type: readonly string[];
}

/** The entry account_payment_custom adds (account_payment_method.py:12). */
export const WIRE_TRANSFER_PAYMENT_METHOD: PaymentMethodInformation = {
  mode: 'unique',
  type: ['bank'],
};

/**
 * _get_payment_method_information (:9-13): add the wire transfer method to the
 * base map. Odoo mutates and returns the super() dict; this returns a new map
 * and leaves `base` untouched.
 */
export function getPaymentMethodInformation(
  base: Readonly<Record<string, PaymentMethodInformation>>,
): Record<string, PaymentMethodInformation> {
  return { ...base, wire_transfer: WIRE_TRANSFER_PAYMENT_METHOD };
}
