/**
 * Odoo 20 `pos.payment` fields added by pos_dpopay (storage extensions).
 * ORM field definitions are out of scope; names are exported for mapping/tests.
 */
export const DPOPAY_PAYMENT_FIELDS = [
  'dpopay_rrn',
  'dpopay_transaction_ref',
  'dpopay_mobile_money_phone',
] as const;

export type DpopayPaymentField = (typeof DPOPAY_PAYMENT_FIELDS)[number];

/**
 * Odoo 20 `pos.payment.method` fields added by pos_dpopay (storage extensions).
 */
export const DPOPAY_PAYMENT_METHOD_FIELDS = [
  'dpopay_client_id',
  'dpopay_client_secret',
  'dpopay_mid',
  'dpopay_tid',
  'dpopay_payment_mode',
  'dpopay_chain_id',
  'dpopay_test_mode',
  'dpopay_bearer_token',
] as const;

export type DpopayPaymentMethodField = (typeof DPOPAY_PAYMENT_METHOD_FIELDS)[number];
