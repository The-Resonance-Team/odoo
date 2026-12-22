import { describe, expect, test } from 'bun:test';

import {
  agreementState,
  checkCancelReason,
  computeFromMoves,
  convertToTwd,
  ecpayApiUrl,
  isEcpayEnabled,
  partnerIsCompanyForTw,
  planModifyInvalidation,
  prepareDefaultReversalValues,
} from '@odoo/addon-l10n-tw-edi-ecpay';

describe('reversal wizard values', () => {
  test('computeFromMoves only fills a single selected move', () => {
    expect(computeFromMoves([{ ecpayInvoiceId: 'AB1', isB2b: true }])).toEqual({
      l10n_tw_edi_ecpay_invoice_id: 'AB1',
      l10n_tw_edi_is_b2b: true,
    });
    expect(computeFromMoves([{ ecpayInvoiceId: 'AB1' }, { ecpayInvoiceId: 'AB2' }])).toEqual({
      l10n_tw_edi_ecpay_invoice_id: false,
      l10n_tw_edi_is_b2b: false,
    });
    expect(computeFromMoves([])).toEqual({
      l10n_tw_edi_ecpay_invoice_id: false,
      l10n_tw_edi_is_b2b: false,
    });
  });

  test('prepareDefaultReversalValues copies the wizard choices', () => {
    const date = new Date(Date.UTC(2025, 0, 6, 15));
    expect(
      prepareDefaultReversalValues({
        move: { ecpayInvoiceId: 'AB1', invoiceCreateDate: date },
        refundAgreementType: 'online',
        allowanceNotifyWay: 'email',
        reason: 'refund',
      }),
    ).toEqual({
      l10n_tw_edi_ecpay_invoice_id: 'AB1',
      l10n_tw_edi_invoice_create_date: date,
      l10n_tw_edi_refund_agreement_type: 'online',
      l10n_tw_edi_allowance_notify_way: 'email',
      l10n_tw_edi_invalidate_reason: 'refund',
    });
  });

  test('planModifyInvalidation only plans sent moves on a modify', () => {
    expect(planModifyInvalidation([{ ecpayInvoiceId: 'AB1' }], false, 'x')).toEqual([]);
    expect(
      planModifyInvalidation(
        [{ ecpayInvoiceId: 'AB1' }, { ecpayInvoiceId: false }, {}],
        true,
        'refund',
      ),
    ).toEqual([{ ecpayInvoiceId: 'AB1', l10n_tw_edi_invalidate_reason: 'refund' }]);
  });

  test('a blank cancel reason is refused', () => {
    expect(checkCancelReason('   ')).toBe('You must provide a reason for canceling the invoice.');
    expect(checkCancelReason('refund')).toBeNull();
  });

  test('the agreement page maps RtnCode 1 to agreed', () => {
    expect(agreementState('1')).toBe('agreed');
    expect(agreementState('0')).toBe('disagreed');
    expect(agreementState('')).toBe('disagreed');
  });
});

describe('company configuration', () => {
  test('isEcpayEnabled needs all three credentials', () => {
    expect(isEcpayEnabled({ merchantId: '1', hashKey: 'k', hashIv: 'v' })).toBe(true);
    expect(isEcpayEnabled({ merchantId: '1', hashKey: 'k', hashIv: '' })).toBe(false);
    expect(isEcpayEnabled({})).toBe(false);
  });

  test('ecpayApiUrl picks the host and the service path', () => {
    expect(ecpayApiUrl('/Issue', false, true)).toBe(
      'https://einvoice-stage.ecpay.com.tw/B2CInvoice/Issue',
    );
    expect(ecpayApiUrl('/Issue', true, false)).toBe(
      'https://einvoice.ecpay.com.tw/B2BInvoice/Issue',
    );
  });
});

describe('partner company compute', () => {
  test('TW partners are companies only with an 8-digit VAT', () => {
    expect(partnerIsCompanyForTw({ countryCode: 'TW', vat: '24153791', hasVat: true })).toBe(true);
    expect(partnerIsCompanyForTw({ countryCode: 'TW', vat: '2415379', hasVat: true })).toBe(false);
    expect(partnerIsCompanyForTw({ countryCode: 'TW', vat: false, hasVat: false })).toBe(false);
  });

  test('non-TW partners are left to the base compute', () => {
    expect(
      partnerIsCompanyForTw({ countryCode: 'VN', vat: '24153791', hasVat: true }),
    ).toBeUndefined();
    expect(
      partnerIsCompanyForTw({ countryCode: false, vat: '24153791', hasVat: true }),
    ).toBeUndefined();
  });
});

describe('convertToTwd', () => {
  test('TWD is returned unchanged and other currencies go through the converter', () => {
    const convert = (amount: number): number => amount * 2;
    expect(convertToTwd(10, 'TWD', convert)).toBe(10);
    expect(convertToTwd(10, 'USD', convert)).toBe(20);
  });
});
