import { describe, expect, test } from 'bun:test';

import { mxRefundProductAccountId } from '@odoo/addon-l10n-mx';

const base = {
  moveCountryCode: 'MX',
  moveType: 'out_refund',
  displayType: 'product',
  returnDiscountAccountId: 42n,
} as const;

describe('MX credit-note product account', () => {
  test('a Mexican customer credit note uses the return/discount account', () => {
    expect(mxRefundProductAccountId(base)).toBe(42n);
  });

  test('every condition is required', () => {
    expect(mxRefundProductAccountId({ ...base, moveCountryCode: 'US' })).toBeNull();
    expect(mxRefundProductAccountId({ ...base, moveCountryCode: null })).toBeNull();
    expect(mxRefundProductAccountId({ ...base, moveType: 'out_invoice' })).toBeNull();
    expect(mxRefundProductAccountId({ ...base, moveType: 'in_refund' })).toBeNull();
    expect(mxRefundProductAccountId({ ...base, displayType: 'payment_term' })).toBeNull();
    expect(mxRefundProductAccountId({ ...base, returnDiscountAccountId: null })).toBeNull();
    // Odoo tests the Many2one's truthiness: 0 never overrides.
    expect(mxRefundProductAccountId({ ...base, returnDiscountAccountId: 0n })).toBeNull();
  });
});
