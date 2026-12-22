import { describe, expect, test } from 'bun:test';

import { invoiceCurrencyRate, type BoeCurrencyRateInput } from '@odoo/addon-l10n-in-boe';
import type { RateRow } from '@odoo/pkg-currency';

const COMPANY_CURRENCY = 1n;
const DOCUMENT_CURRENCY = 2n;
const ROOT_COMPANY = 7n;

const rows: readonly RateRow[] = [
  { currency: COMPANY_CURRENCY, company: null, day: '2026-01-01', rate: 1 },
  { currency: DOCUMENT_CURRENCY, company: null, day: '2026-01-01', rate: 0.5 },
  { currency: DOCUMENT_CURRENCY, company: null, day: '2026-06-01', rate: 0.25 },
];

function rate(overrides: Partial<BoeCurrencyRateInput> = {}) {
  return invoiceCurrencyRate({
    companyCurrencyId: COMPANY_CURRENCY,
    documentCurrencyId: DOCUMENT_CURRENCY,
    rates: rows,
    rootCompanyId: ROOT_COMPANY,
    shippingBillDate: '2026-03-01',
    today: '2026-07-01',
    ...overrides,
  });
}

describe('invoiceCurrencyRate', () => {
  test('selects the rate before the shipping bill date', () => {
    expect(rate()).toBe(0.5);
  });

  test('a row dated exactly the shipping bill date is not a before row', () => {
    expect(rate({ shippingBillDate: '2026-06-01' })).toBe(0.5);
  });

  test('without a shipping bill date it uses today', () => {
    expect(rate({ shippingBillDate: null })).toBe(0.25);
    expect(rate({ shippingBillDate: '', today: '2026-02-01' })).toBe(0.5);
  });

  test('the same currency converts to 1 without rates', () => {
    expect(rate({ documentCurrencyId: COMPANY_CURRENCY, rates: [] })).toBe(1);
  });

  test('a root-company rate outranks a global one', () => {
    const companyRows: readonly RateRow[] = [
      { currency: DOCUMENT_CURRENCY, company: null, day: '2026-01-01', rate: 0.5 },
      { currency: DOCUMENT_CURRENCY, company: ROOT_COMPANY, day: '2026-06-01', rate: 0.25 },
    ];
    expect(rate({ rates: companyRows, shippingBillDate: null })).toBe(0.25);
  });
});
