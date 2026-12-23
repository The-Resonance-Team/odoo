import { describe, expect, test } from 'bun:test';

import { prepareEcpayInvoice, type TwEcpayCompany } from '@odoo/addon-l10n-tw-edi-ecpay-sale';

const twEnabled: TwEcpayCompany = {
  countryCode: 'TW',
  ecpay: { merchantId: '2000132', hashKey: 'key', hashIv: 'iv' },
};

const base = { partner_id: 12, move_type: 'out_invoice', journal_id: 3 };

// l10n_tw_edi_ecpay_sale/tests/test_edi_sale_order.py:14-40 test_01: the sale
// order values are the invoice values.
const odooTestOrder = {
  isPrint: true,
  loveCode: 'ABC123',
  carrierType: '2',
  carrierNumber: '12345678',
  carrierNumber2: '87654321',
};

describe('prepareEcpayInvoice', () => {
  test('test_01: the five sale order ECPay values reach the invoice', () => {
    expect(prepareEcpayInvoice(base, { company: twEnabled, order: odooTestOrder })).toEqual({
      partner_id: 12,
      move_type: 'out_invoice',
      journal_id: 3,
      l10n_tw_edi_is_print: true,
      l10n_tw_edi_love_code: 'ABC123',
      l10n_tw_edi_carrier_type: '2',
      l10n_tw_edi_carrier_number: '12345678',
      l10n_tw_edi_carrier_number_2: '87654321',
    });
  });

  test('empty values are written too, exactly like res.update', () => {
    const empty = {
      isPrint: false,
      loveCode: false as const,
      carrierType: false as const,
      carrierNumber: false as const,
      carrierNumber2: false as const,
    };
    expect(prepareEcpayInvoice(base, { company: twEnabled, order: empty })).toEqual({
      ...base,
      l10n_tw_edi_is_print: false,
      l10n_tw_edi_love_code: false,
      l10n_tw_edi_carrier_type: false,
      l10n_tw_edi_carrier_number: false,
      l10n_tw_edi_carrier_number_2: false,
    });
  });

  test('a non-TW company leaves the base invoice values untouched', () => {
    const result = prepareEcpayInvoice(base, {
      company: { ...twEnabled, countryCode: 'VN' },
      order: odooTestOrder,
    });
    expect(result).toEqual(base);
  });

  test('a TW company without complete ECPay credentials leaves the base untouched', () => {
    const result = prepareEcpayInvoice(base, {
      company: { countryCode: 'TW', ecpay: { merchantId: '2000132', hashKey: 'key' } },
      order: odooTestOrder,
    });
    expect(result).toEqual(base);
    expect('l10n_tw_edi_is_print' in result).toBe(false);
  });

  test('the caller base object is not mutated', () => {
    const original = { ...base };
    prepareEcpayInvoice(original, { company: twEnabled, order: odooTestOrder });
    expect(original).toEqual(base);
  });
});
