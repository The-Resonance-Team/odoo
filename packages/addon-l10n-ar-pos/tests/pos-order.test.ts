import { describe, expect, test } from 'bun:test';

import {
  isArgentineanCompany,
  orderPartnerId,
  refundOrderPartnerId,
  shouldSetToInvoice,
} from '@odoo/addon-l10n-ar-pos';

// Ported from the frontend patches of odoo-old/addons/l10n_ar_pos/static/src/app/
// (Odoo 20 @ 67611077d3ee).

describe('Argentinean company check (pos_order.js:5-7, pos_store.js:14-16)', () => {
  test('Argentina is the AR country code', () => {
    expect(isArgentineanCompany('AR')).toBe(true);
  });

  test('another, lowercase, missing or unset country is not Argentina', () => {
    expect(isArgentineanCompany('UY')).toBe(false);
    expect(isArgentineanCompany('ar')).toBe(false);
    expect(isArgentineanCompany(null)).toBe(false);
    expect(isArgentineanCompany(undefined)).toBe(false);
  });
});

describe('payment screen (payment_screen.js:5-10)', () => {
  test('an Argentine order is always set to invoice', () => {
    expect(shouldSetToInvoice(true)).toBe(true);
  });

  test('any other POS keeps the base behavior', () => {
    expect(shouldSetToInvoice(false)).toBe(false);
  });
});

describe('product screen default partner (product_screen.js:9-13)', () => {
  test('an Argentine order without a partner gets the anonymous final consumer', () => {
    expect(orderPartnerId({ isAr: true, currentPartnerId: null, consumidorFinalId: 9n })).toBe(9n);
    expect(orderPartnerId({ isAr: true, currentPartnerId: undefined, consumidorFinalId: 9n })).toBe(
      9n,
    );
  });

  test('an existing partner is never replaced', () => {
    expect(
      orderPartnerId({ isAr: true, currentPartnerId: 4n, consumidorFinalId: 9n }),
    ).toBeUndefined();
  });

  test('any other POS assigns nothing', () => {
    expect(
      orderPartnerId({ isAr: false, currentPartnerId: null, consumidorFinalId: 9n }),
    ).toBeUndefined();
  });
});

describe('refund order partner (ticket_screen.js:4-18)', () => {
  const base = { isAr: true, partnerId: 4n, consumidorFinalId: 9n } as const;

  test('any other POS delegates to the base implementation', () => {
    expect(
      refundOrderPartnerId({ ...base, isAr: false, destinationPartnerId: null }),
    ).toBeUndefined();
  });

  test('a destination without partner receives the refund partner', () => {
    expect(refundOrderPartnerId({ ...base, destinationPartnerId: null })).toBe(4n);
  });

  test('a destination holding the anonymous final consumer is replaced', () => {
    expect(refundOrderPartnerId({ ...base, destinationPartnerId: 9n })).toBe(4n);
  });

  test('a destination with another partner is left alone', () => {
    expect(refundOrderPartnerId({ ...base, destinationPartnerId: 5n })).toBeNull();
  });

  test('no refund partner sets nothing', () => {
    expect(
      refundOrderPartnerId({ ...base, partnerId: null, destinationPartnerId: null }),
    ).toBeNull();
  });
});
