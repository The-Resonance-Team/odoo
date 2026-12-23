import { describe, expect, test } from 'bun:test';

import {
  computeIsB2b,
  posOrderInvoiceSendPlan,
  prepareInvoiceVals,
  type PosOrderEcpaySource,
} from '@odoo/addon-l10n-tw-edi-ecpay-pos';

function source(overrides: Partial<PosOrderEcpaySource> = {}): PosOrderEcpaySource {
  return {
    companyId: 1,
    configIsEcpayEnabled: true,
    isPrint: true,
    loveCode: false,
    carrierType: '1',
    carrierNumber: '12345678',
    carrierNumber2: false,
    refundedMove: null,
    ...overrides,
  };
}

describe('POS order to ECPay invoice values', () => {
  test('computeIsB2b is the commercial partner company flag', () => {
    expect(computeIsB2b(true)).toBe(true);
    expect(computeIsB2b(false)).toBe(false);
  });

  test('a TW order copies its five ECPay values onto the invoice values', () => {
    const result = prepareInvoiceVals(
      { journal_id: 3 },
      { fiscalCountryCode: 'TW', orders: [source()] },
    );
    expect(result).toEqual({
      values: {
        journal_id: 3,
        l10n_tw_edi_is_print: true,
        l10n_tw_edi_love_code: false,
        l10n_tw_edi_carrier_type: '1',
        l10n_tw_edi_carrier_number: '12345678',
        l10n_tw_edi_carrier_number_2: false,
      },
      error: null,
    });
  });

  test('a non-TW order leaves the invoice values untouched', () => {
    const base = { journal_id: 3 };
    const result = prepareInvoiceVals(base, {
      fiscalCountryCode: 'VN',
      orders: [source()],
    });
    expect(result).toEqual({ values: base, error: null });
  });

  test('orders from different companies cannot be consolidated, whatever the country', () => {
    const expected = {
      values: null,
      error: 'POS orders from different companies cannot be consolidated into one invoice.',
    };
    expect(
      prepareInvoiceVals(
        {},
        {
          fiscalCountryCode: 'TW',
          orders: [source(), source({ companyId: 2 })],
        },
      ),
    ).toEqual(expected);
    expect(
      prepareInvoiceVals(
        {},
        {
          fiscalCountryCode: 'VN',
          orders: [source(), source({ companyId: 2 })],
        },
      ),
    ).toEqual(expected);
  });

  test('with ECPay enabled, TW orders cannot be consolidated', () => {
    expect(
      prepareInvoiceVals(
        {},
        {
          fiscalCountryCode: 'TW',
          orders: [source(), source({ configIsEcpayEnabled: false })],
        },
      ),
    ).toEqual({
      values: null,
      error: 'With EcPay enabled, POS orders cannot be consolidated into one invoice.',
    });
  });

  test('TW orders without any ECPay config still copy the first order', () => {
    const result = prepareInvoiceVals(
      {},
      {
        fiscalCountryCode: 'TW',
        orders: [
          source({ configIsEcpayEnabled: false, isPrint: false, carrierType: '2' }),
          source({
            configIsEcpayEnabled: false,
            isPrint: true,
            carrierType: '4',
          }),
        ],
      },
    );
    expect(result.error).toBeNull();
    expect(result.values?.l10n_tw_edi_is_print).toBe(false);
    expect(result.values?.l10n_tw_edi_carrier_type).toBe('2');
  });

  test('a refund copies the original invoice id and date and forces offline e-mail', () => {
    const invoiceCreateDate = new Date(Date.UTC(2026, 0, 15, 2, 0, 0));
    const result = prepareInvoiceVals(
      {},
      {
        fiscalCountryCode: 'TW',
        orders: [
          source({
            refundedMove: {
              ecpayInvoiceId: 'AB11100099',
              invoiceCreateDate,
            },
          }),
        ],
      },
    );
    expect(result.values).toMatchObject({
      l10n_tw_edi_ecpay_invoice_id: 'AB11100099',
      l10n_tw_edi_invoice_create_date: invoiceCreateDate,
      l10n_tw_edi_refund_agreement_type: 'offline',
      l10n_tw_edi_allowance_notify_way: 'email',
    });
  });

  test('a refunded order without a move writes false values', () => {
    const result = prepareInvoiceVals(
      {},
      {
        fiscalCountryCode: 'TW',
        orders: [source({ refundedMove: { ecpayInvoiceId: false, invoiceCreateDate: false } })],
      },
    );
    expect(result.values).toMatchObject({
      l10n_tw_edi_ecpay_invoice_id: false,
      l10n_tw_edi_invoice_create_date: false,
    });
  });

  test('the base object is not mutated', () => {
    const base = { journal_id: 3 };
    prepareInvoiceVals(base, { fiscalCountryCode: 'TW', orders: [source()] });
    expect(base).toEqual({ journal_id: 3 });
  });

  test('an empty order list is a programming error', () => {
    expect(() => prepareInvoiceVals({}, { fiscalCountryCode: 'TW', orders: [] })).toThrow();
  });

  test('the send plan needs TW and complete ECPay credentials', () => {
    expect(posOrderInvoiceSendPlan({ fiscalCountryCode: 'TW', isEcpayEnabled: true })).toEqual({
      send: true,
      context: { skip_invoice_sync: true },
    });
    expect(posOrderInvoiceSendPlan({ fiscalCountryCode: 'TW', isEcpayEnabled: false })).toEqual({
      send: false,
      context: null,
    });
    expect(posOrderInvoiceSendPlan({ fiscalCountryCode: 'VN', isEcpayEnabled: true })).toEqual({
      send: false,
      context: null,
    });
  });
});
