// account_payment_custom/models/payment_transaction.py
// (Odoo 20 @ 67611077d3ee), _should_create_payment (:11-13).

/**
 * _should_create_payment (:11-13): keep the base decision but never create a
 * payment for Pay on Invoice. The base decision is the caller's input.
 */
export function shouldCreatePayment(input: {
  readonly baseShouldCreate: boolean;
  readonly paymentMethodCode: string | null;
}): boolean {
  return input.baseShouldCreate && input.paymentMethodCode !== 'pay_on_invoice';
}
