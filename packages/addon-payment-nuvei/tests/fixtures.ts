// Fixtures from addons/payment_nuvei/tests/common.py (Odoo 20 @ 67611077d3ee):
// the dummy provider credentials, amount and reference used by the Nuvei tests.

export const AMOUNT = 1111.11;
export const REFERENCE = 'Test Transaction';
export const MERCHANT_IDENTIFIER = '123456abc';
export const SITE_IDENTIFIER = '1234';
export const SECRET_KEY = 'dummy';

export const PAYMENT_DATA_SIGNATURE =
  '5361e831a6ed08ddd47d52fc511a605518e2696f302b301d709f950e91398f63';

export const PAYMENT_DATA: Readonly<Record<string, unknown>> = {
  ppp_status: 'OK',
  currency: 'USD',
  PPP_TransactionID: '489616878',
  payment_method: 'cc_card',
  productId: REFERENCE,
  responseTimeStamp: '2024-09-06.22:27:37',
  message: 'Success',
  Error: 'Success',
  Status: 'APPROVED',
  advanceResponseChecksum: PAYMENT_DATA_SIGNATURE,
  totalAmount: AMOUNT,
  TransactionID: '7110000000004858227',
  item_amount_1: AMOUNT,
  item_quantity_1: '1',
};
