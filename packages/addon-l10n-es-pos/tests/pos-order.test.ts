import { describe, expect, test } from 'bun:test';

import {
  canBeSimplifiedInvoiced,
  invoiceJournalId,
  invoicePartnerId,
  orderInvoiceName,
  simplifiedInvoiceNumber,
  waitForPushOrder,
} from '@odoo/addon-l10n-es-pos';

describe('simplifiedInvoiceNumber (pos_order.py:10-16)', () => {
  test('a simplified order is numbered by its account move', () => {
    expect(simplifiedInvoiceNumber(true, 'F2/0001')).toBe('F2/0001');
  });

  test('a simplified order without a move name has no number', () => {
    expect(simplifiedInvoiceNumber(true, null)).toBeNull();
  });

  test('a non-simplified order has no number even with a move', () => {
    expect(simplifiedInvoiceNumber(false, 'F1/0001')).toBeNull();
  });
});

describe('invoicePartnerId (pos_order.py:18-28)', () => {
  const base = {
    partnerId: null,
    isSpanish: true,
    isSimplified: true,
    accountMoveId: null,
    toInvoice: true,
    simplifiedPartnerId: 10n,
  } as const;

  test('a Spanish simplified order without a partner gets the simplified partner', () => {
    expect(invoicePartnerId(base)).toBe(10n);
  });

  test('an existing partner is kept', () => {
    expect(invoicePartnerId({ ...base, partnerId: 3n })).toBe(3n);
  });

  test('an order with a move is skipped', () => {
    expect(invoicePartnerId({ ...base, accountMoveId: 5n })).toBeNull();
  });

  test('an order not requesting an invoice is skipped', () => {
    expect(invoicePartnerId({ ...base, toInvoice: false })).toBeNull();
  });

  test('a non-simplified order is skipped', () => {
    expect(invoicePartnerId({ ...base, isSimplified: false })).toBeNull();
  });

  test('a non-Spanish POS returns the partner unchanged', () => {
    expect(invoicePartnerId({ ...base, isSpanish: false })).toBeNull();
  });
});

describe('invoiceJournalId (pos_order.py:30-34)', () => {
  const base = { journalId: 4n, isSpanish: true, isSimplified: true, simplifiedJournalId: 9n };

  test('a Spanish simplified invoice uses the simplified journal', () => {
    expect(invoiceJournalId(base)).toBe(9n);
  });

  test('a Spanish regular invoice keeps the POS journal', () => {
    expect(invoiceJournalId({ ...base, isSimplified: false })).toBe(4n);
  });

  test('a non-Spanish POS keeps the POS journal', () => {
    expect(invoiceJournalId({ ...base, isSpanish: false })).toBe(4n);
  });

  test("an unset simplified journal gives Odoo's False, not the POS journal", () => {
    expect(invoiceJournalId({ ...base, simplifiedJournalId: null })).toBeNull();
  });
});

describe('orderInvoiceName (pos_order.py:36-37, order_payment_validation.js:12-20)', () => {
  test('a Spanish POS assigns the account move name', () => {
    expect(orderInvoiceName(true, 'INV/2026/00001')).toBe('INV/2026/00001');
  });

  test('a Spanish POS assigns an empty move name too', () => {
    expect(orderInvoiceName(true, null)).toBeNull();
  });

  test('another POS assigns nothing', () => {
    expect(orderInvoiceName(false, 'INV/2026/00001')).toBeUndefined();
  });
});

describe('canBeSimplifiedInvoiced (pos_order.js:6-12)', () => {
  const base = {
    isSpanish: true,
    priceIncl: 999.99,
    currencyRounding: 0.01,
    simplifiedInvoiceLimit: 1000,
  };

  test('a rounded amount strictly below the limit is simplifiable', () => {
    expect(canBeSimplifiedInvoiced(base)).toBe(true);
  });

  test('an amount exactly at the limit is not simplifiable', () => {
    expect(canBeSimplifiedInvoiced({ ...base, priceIncl: 1000 })).toBe(false);
  });

  test('the amount is rounded before the comparison', () => {
    expect(canBeSimplifiedInvoiced({ ...base, priceIncl: 999.995 })).toBe(false);
  });

  test('a non-Spanish POS is never simplifiable', () => {
    expect(canBeSimplifiedInvoiced({ ...base, isSpanish: false, priceIncl: 0 })).toBe(false);
  });

  test('the l10n_es default limit is 400', () => {
    expect(
      canBeSimplifiedInvoiced({ ...base, priceIncl: 399.99, simplifiedInvoiceLimit: 400 }),
    ).toBe(true);
    expect(canBeSimplifiedInvoiced({ ...base, priceIncl: 400, simplifiedInvoiceLimit: 400 })).toBe(
      false,
    );
  });

  test('a currency with rounding 1 rounds to the unit', () => {
    const whole = { ...base, currencyRounding: 1 };
    expect(canBeSimplifiedInvoiced({ ...whole, priceIncl: 998 })).toBe(true);
    expect(canBeSimplifiedInvoiced({ ...whole, priceIncl: 999.5 })).toBe(false);
  });
});

describe('waitForPushOrder (pos_order.js:13-15)', () => {
  test('a Spanish POS always waits', () => {
    expect(waitForPushOrder(true, false)).toBe(true);
  });

  test('another POS keeps the base answer', () => {
    expect(waitForPushOrder(false, false)).toBe(false);
    expect(waitForPushOrder(false, true)).toBe(true);
  });
});
