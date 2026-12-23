import { describe, expect, test } from 'bun:test';

import {
  askEcpayInfoPlan,
  ecpayInfoFromPopup,
  ecpayInvoiceInfo,
  invoiceButtonWriteValues,
  isPrintEcpayInvoice,
  orderSetupPlan,
  partnerEcpayPlan,
  paymentScreenSetupPlan,
  paymentTogglePlan,
  refundPartnerPlan,
  type IsPrintEcpayInvoiceInput,
} from '@odoo/addon-l10n-tw-edi-ecpay-pos';

describe('ECPay POS frontend decisions', () => {
  test('setEcpayInvoiceInfo assigns every field and defaults omitted ones to false', () => {
    expect(ecpayInvoiceInfo()).toEqual({
      l10n_tw_edi_is_print: false,
      l10n_tw_edi_love_code: false,
      l10n_tw_edi_carrier_type: false,
      l10n_tw_edi_carrier_number: false,
      l10n_tw_edi_carrier_number_2: false,
    });
    expect(ecpayInvoiceInfo({ l10n_tw_edi_is_print: true })).toEqual({
      l10n_tw_edi_is_print: true,
      l10n_tw_edi_love_code: false,
      l10n_tw_edi_carrier_type: false,
      l10n_tw_edi_carrier_number: false,
      l10n_tw_edi_carrier_number_2: false,
    });
    expect(
      ecpayInvoiceInfo({ l10n_tw_edi_love_code: '123', l10n_tw_edi_carrier_type: '3' }),
    ).toEqual({
      l10n_tw_edi_is_print: false,
      l10n_tw_edi_love_code: '123',
      l10n_tw_edi_carrier_type: '3',
      l10n_tw_edi_carrier_number: false,
      l10n_tw_edi_carrier_number_2: false,
    });
  });

  test('the popup payload is renamed to the ORM fields', () => {
    expect(
      ecpayInfoFromPopup({
        loveCode: '123',
        carrierType: '4',
        carrierNumber: '111',
        carrierNumber2: '222',
      }),
    ).toEqual({
      l10n_tw_edi_love_code: '123',
      l10n_tw_edi_carrier_type: '4',
      l10n_tw_edi_carrier_number: '111',
      l10n_tw_edi_carrier_number_2: '222',
    });
    expect(ecpayInfoFromPopup({ carrierType: '1' })).toEqual({
      l10n_tw_edi_love_code: undefined,
      l10n_tw_edi_carrier_type: '1',
      l10n_tw_edi_carrier_number: undefined,
      l10n_tw_edi_carrier_number_2: undefined,
    });
  });

  test('order setup assigns the walk-in customer and derives B2B', () => {
    expect(
      orderSetupPlan({
        fiscalCountryCode: 'TW',
        isEcpayEnabled: true,
        partnerId: null,
        walkInCustomerId: 7,
        commercialPartnerIsCompany: true,
      }),
    ).toEqual({ assignPartnerId: 7, isB2b: true });
    expect(
      orderSetupPlan({
        fiscalCountryCode: 'TW',
        isEcpayEnabled: true,
        partnerId: 3,
        walkInCustomerId: 7,
        commercialPartnerIsCompany: false,
      }),
    ).toEqual({ assignPartnerId: null, isB2b: false });
    expect(
      orderSetupPlan({
        fiscalCountryCode: 'TW',
        isEcpayEnabled: true,
        partnerId: null,
        walkInCustomerId: null,
        commercialPartnerIsCompany: true,
      }),
    ).toEqual({ assignPartnerId: null, isB2b: null });
    expect(
      orderSetupPlan({
        fiscalCountryCode: 'VN',
        isEcpayEnabled: true,
        partnerId: null,
        walkInCustomerId: 7,
        commercialPartnerIsCompany: true,
      }),
    ).toEqual({ assignPartnerId: null, isB2b: null });
  });

  test('setPartner turns invoicing on with a partner and clears everything without one', () => {
    expect(
      partnerEcpayPlan({
        fiscalCountryCode: 'TW',
        isEcpayEnabled: true,
        hasPartner: true,
        commercialPartnerIsCompany: true,
      }),
    ).toEqual({
      applies: true,
      toInvoice: true,
      ecpayInfo: {
        l10n_tw_edi_is_print: true,
        l10n_tw_edi_love_code: false,
        l10n_tw_edi_carrier_type: false,
        l10n_tw_edi_carrier_number: false,
        l10n_tw_edi_carrier_number_2: false,
      },
      isB2b: true,
    });
    expect(
      partnerEcpayPlan({
        fiscalCountryCode: 'TW',
        isEcpayEnabled: true,
        hasPartner: false,
        commercialPartnerIsCompany: true,
      }),
    ).toEqual({
      applies: true,
      toInvoice: false,
      ecpayInfo: ecpayInvoiceInfo({}),
      isB2b: false,
    });
    expect(
      partnerEcpayPlan({
        fiscalCountryCode: 'TW',
        isEcpayEnabled: false,
        hasPartner: true,
        commercialPartnerIsCompany: true,
      }),
    ).toEqual({ applies: false, toInvoice: null, ecpayInfo: null, isB2b: null });
  });

  test('isPrintEcpayInvoice needs every condition', () => {
    const all: IsPrintEcpayInvoiceInput = {
      isEcpayEnabled: true,
      fiscalCountryCode: 'TW',
      isToInvoice: true,
      isPrint: true,
      isB2b: false,
      hasRefundedOrderLine: false,
    };
    expect(isPrintEcpayInvoice(all)).toBe(true);
    expect(isPrintEcpayInvoice({ ...all, isEcpayEnabled: false })).toBe(false);
    expect(isPrintEcpayInvoice({ ...all, fiscalCountryCode: 'VN' })).toBe(false);
    expect(isPrintEcpayInvoice({ ...all, fiscalCountryCode: null })).toBe(false);
    expect(isPrintEcpayInvoice({ ...all, isToInvoice: false })).toBe(false);
    expect(isPrintEcpayInvoice({ ...all, isPrint: false })).toBe(false);
    expect(isPrintEcpayInvoice({ ...all, isB2b: true })).toBe(false);
    expect(isPrintEcpayInvoice({ ...all, hasRefundedOrderLine: true })).toBe(false);
  });

  test('askEcpayInfoPlan asks only for a TW ECPay order with a partner, not invoiced, not refunded, not B2B', () => {
    const all = {
      fiscalCountryCode: 'TW',
      isEcpayEnabled: true,
      hasOrderPartner: true,
      isToInvoice: false,
      hasRefundedOrderLine: false,
      isB2b: false,
    };
    expect(askEcpayInfoPlan(all)).toEqual({ ask: true, clearInfo: false });
    expect(askEcpayInfoPlan({ ...all, isToInvoice: true })).toEqual({
      ask: false,
      clearInfo: true,
    });
    expect(askEcpayInfoPlan({ ...all, hasOrderPartner: false })).toEqual({
      ask: false,
      clearInfo: true,
    });
  });

  test('payment screen setup and toggle plans', () => {
    expect(
      paymentScreenSetupPlan({
        fiscalCountryCode: 'TW',
        isEcpayEnabled: true,
        hasPartner: true,
      }),
    ).toEqual({
      setToInvoice: true,
      ecpayInfo: ecpayInvoiceInfo({ l10n_tw_edi_is_print: true }),
    });
    expect(
      paymentScreenSetupPlan({
        fiscalCountryCode: 'TW',
        isEcpayEnabled: true,
        hasPartner: false,
      }),
    ).toBeNull();

    expect(paymentTogglePlan(false)).toEqual({
      setToInvoice: false,
      ecpayInfo: ecpayInvoiceInfo({}),
    });
    expect(paymentTogglePlan(true)).toBeNull();
  });

  test('the invoice button writes carrier values, or the print flag', () => {
    expect(
      invoiceButtonWriteValues({
        isPrint: false,
        loveCode: '123',
        carrierType: '3',
        carrierNumber: '/ABC1234',
        carrierNumber2: false,
      }),
    ).toEqual({
      l10n_tw_edi_love_code: '123',
      l10n_tw_edi_carrier_type: '3',
      l10n_tw_edi_carrier_number: '/ABC1234',
      l10n_tw_edi_carrier_number_2: false,
    });
    expect(
      invoiceButtonWriteValues({
        isPrint: true,
        loveCode: false,
        carrierType: false,
        carrierNumber: false,
        carrierNumber2: false,
      }),
    ).toEqual({ l10n_tw_edi_is_print: true });
  });

  test('a refund order partner is replaceable only when empty or the walk-in customer', () => {
    const base = {
      fiscalCountryCode: 'TW',
      isEcpayEnabled: true,
      currentPartnerId: null,
      walkInCustomerId: 7,
      hasNewPartner: true,
    };
    expect(refundPartnerPlan(base)).toEqual({
      applies: true,
      canSetPartner: true,
      setPartner: true,
    });
    expect(refundPartnerPlan({ ...base, currentPartnerId: 7 })).toEqual({
      applies: true,
      canSetPartner: true,
      setPartner: true,
    });
    expect(refundPartnerPlan({ ...base, currentPartnerId: 3 })).toEqual({
      applies: true,
      canSetPartner: false,
      setPartner: false,
    });
    expect(refundPartnerPlan({ ...base, hasNewPartner: false })).toEqual({
      applies: true,
      canSetPartner: true,
      setPartner: false,
    });
    expect(refundPartnerPlan({ ...base, fiscalCountryCode: 'VN' })).toEqual({
      applies: false,
      canSetPartner: false,
      setPartner: false,
    });
  });
});
