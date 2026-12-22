import { describe, expect, test } from 'bun:test';

import {
  firstSriPayment,
  fiscalCountryCodes,
  sriPaymentXmlidForPaymentMethodCode,
  type SriPaymentRow,
} from '../index';

describe('payment method SRI mapping', () => {
  // l10n_ec_sale/models/payment_method.py:22-32
  test('maps the three SRI payment method codes to their xmlids', () => {
    expect(sriPaymentXmlidForPaymentMethodCode('card')).toBe('l10n_ec.P19');
    expect(sriPaymentXmlidForPaymentMethodCode('bank_transfer')).toBe('l10n_ec.P20');
    expect(sriPaymentXmlidForPaymentMethodCode('bank_account')).toBe('l10n_ec.P21');
  });

  test('returns null for other, empty and unset codes', () => {
    expect(sriPaymentXmlidForPaymentMethodCode('new')).toBeNull();
    expect(sriPaymentXmlidForPaymentMethodCode('')).toBeNull();
    expect(sriPaymentXmlidForPaymentMethodCode(null)).toBeNull();
    expect(sriPaymentXmlidForPaymentMethodCode(undefined)).toBeNull();
  });
});

describe('fiscal_country_codes default', () => {
  // l10n_ec_sale/models/payment_method.py:9-10
  test('joins one code per company with a comma and keeps duplicates', () => {
    expect(fiscalCountryCodes(['EC'])).toBe('EC');
    expect(fiscalCountryCodes(['EC', 'US'])).toBe('EC,US');
    expect(fiscalCountryCodes(['EC', 'EC'])).toBe('EC,EC');
  });

  test('is empty when there are no companies', () => {
    expect(fiscalCountryCodes([])).toBe('');
  });
});

describe('sale order SRI payment default', () => {
  // l10n_ec_sale/models/sale_order.py:7-12 with
  // l10n_ec/models/l10n_ec_sri_payment.py:11 (_order = "sequence, id").
  const rows: SriPaymentRow[] = [
    { id: 3n, sequence: 10 },
    { id: 1n, sequence: 10 },
    { id: 2n, sequence: 5 },
  ];

  test('picks the first row by sequence then id', () => {
    expect(firstSriPayment(rows)).toEqual({ id: 2n, sequence: 5 });
  });

  test('breaks a sequence tie by the lower id', () => {
    expect(
      firstSriPayment([
        { id: 3n, sequence: 10 },
        { id: 1n, sequence: 10 },
      ]),
    ).toEqual({ id: 1n, sequence: 10 });
  });

  test('returns null when no payment method exists', () => {
    expect(firstSriPayment([])).toBeNull();
  });

  // tests/test_l10n_ec_account_sale.py:43-56: a method whose sequence is
  // lower than the current first becomes the default of a new order.
  test('a method with a lower sequence becomes the default', () => {
    const existing = [{ id: 1n, sequence: 10 }];
    expect(firstSriPayment(existing)).toEqual({ id: 1n, sequence: 10 });
    expect(firstSriPayment([...existing, { id: 4n, sequence: 9 }])).toEqual({
      id: 4n,
      sequence: 9,
    });
  });
});
