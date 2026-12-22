import { describe, expect, test } from 'bun:test';

import { huReportTaxTotals, type HuTaxTotals } from '@odoo/addon-l10n-hu-edi';

// Ported from odoo-old/addons/l10n_hu_edi/tests/test_invoice_xml.py
// (test_multi_currency_tax_sign, test_invoice_report_vat_huf_non_huf_company)
// and models/account_move.py:1028-1076 (Odoo 20).

const HUF = { name: 'HUF', decimalPlaces: 2 };
const eurRate = 380.77;

function vatTotals(overrides: Partial<HuTaxTotals> = {}): HuTaxTotals {
  return {
    base_amount_currency: 10000,
    tax_amount_currency: 2700,
    total_amount_currency: 12700,
    other_key: 'kept',
    subtotals: [
      {
        base_amount_currency: 10000,
        tax_amount: 2700,
        tax_groups: [{ tax_amount_currency: 2700, tax_amount: 2700, group_name: 'VAT 27%' }],
      },
    ],
    ...overrides,
  };
}

describe('_l10n_hu_get_invoice_totals_for_report (account_move.py:1028-1076)', () => {
  test('HUF company sums the tax-line balances and signs by direction', () => {
    const sale = huReportTaxTotals({
      taxTotals: vatTotals(),
      isRefund: false,
      companyCurrencyIsHuf: true,
      hufRate: 1,
      vatLines: [{ balance: -2700, amountCurrency: -2700 }],
      isPurchaseDocument: false,
      hufCurrency: HUF,
    });
    expect(sale?.total_vat_amount_in_huf).toBe(2700);

    const bill = huReportTaxTotals({
      taxTotals: vatTotals(),
      isRefund: false,
      companyCurrencyIsHuf: true,
      hufRate: 1,
      vatLines: [{ balance: 2700, amountCurrency: 2700 }],
      isPurchaseDocument: true,
      hufCurrency: HUF,
    });
    expect(bill?.total_vat_amount_in_huf).toBe(2700);
  });

  test('non-HUF company converts each tax line to HUF', () => {
    // 2700 EUR * 380.77 = 1,028,079 HUF (test_invoice_report_vat_huf_non_huf_company).
    const sale = huReportTaxTotals({
      taxTotals: vatTotals(),
      isRefund: false,
      companyCurrencyIsHuf: false,
      hufRate: eurRate,
      vatLines: [{ balance: -2700, amountCurrency: -2700 }],
      isPurchaseDocument: false,
      hufCurrency: HUF,
    });
    expect(sale?.total_vat_amount_in_huf).toBe(1028079);

    const refund = huReportTaxTotals({
      taxTotals: vatTotals(),
      isRefund: false,
      companyCurrencyIsHuf: false,
      hufRate: eurRate,
      vatLines: [{ balance: 2700, amountCurrency: 2700 }],
      isPurchaseDocument: false,
      hufCurrency: HUF,
    });
    expect(refund?.total_vat_amount_in_huf).toBe(-1028079);

    const bill = huReportTaxTotals({
      taxTotals: vatTotals(),
      isRefund: false,
      companyCurrencyIsHuf: false,
      hufRate: eurRate,
      vatLines: [{ balance: 2700, amountCurrency: 2700 }],
      isPurchaseDocument: true,
      hufCurrency: HUF,
    });
    expect(bill?.total_vat_amount_in_huf).toBe(1028079);

    const billRefund = huReportTaxTotals({
      taxTotals: vatTotals(),
      isRefund: false,
      companyCurrencyIsHuf: false,
      hufRate: eurRate,
      vatLines: [{ balance: -2700, amountCurrency: -2700 }],
      isPurchaseDocument: true,
      hufCurrency: HUF,
    });
    expect(billRefund?.total_vat_amount_in_huf).toBe(-1028079);
  });

  test('refund tax totals are inverted, other keys are kept', () => {
    const totals = huReportTaxTotals({
      taxTotals: vatTotals(),
      isRefund: true,
      companyCurrencyIsHuf: true,
      hufRate: 1,
      vatLines: [{ balance: 2700, amountCurrency: 2700 }],
      isPurchaseDocument: false,
      hufCurrency: HUF,
    });
    expect(totals?.base_amount_currency).toBe(-10000);
    expect(totals?.tax_amount_currency).toBe(-2700);
    expect(totals?.other_key).toBe('kept');
    expect(totals?.subtotals?.[0]?.base_amount_currency).toBe(-10000);
    expect(totals?.subtotals?.[0]?.tax_groups?.[0]?.tax_amount_currency).toBe(-2700);
    expect(totals?.subtotals?.[0]?.tax_groups?.[0]?.group_name).toBe('VAT 27%');
    expect(totals?.total_vat_amount_in_huf).toBe(-2700);
  });

  test('no tax totals stays empty', () => {
    expect(
      huReportTaxTotals({
        taxTotals: null,
        isRefund: false,
        companyCurrencyIsHuf: true,
        hufRate: 1,
        vatLines: [],
        isPurchaseDocument: false,
        hufCurrency: HUF,
      }),
    ).toBeNull();
  });
});
