import { describe, expect, test } from 'bun:test';

import {
  allowanceEndpoint,
  allowanceResult,
  buyerCreationResult,
  invalidateGuard,
  invalidateResult,
  invoiceInfoResult,
  issueInvoiceResult,
  queryInvoiceInfoGuard,
} from '@odoo/addon-l10n-tw-edi-ecpay';

describe('buyerCreationResult', () => {
  test('codes 1 and 6160052 continue', () => {
    expect(buyerCreationResult({ RtnCode: 1 })).toEqual({ ok: true });
    expect(buyerCreationResult({ RtnCode: '6160052' })).toEqual({ ok: true });
  });

  test('other codes return the split message', () => {
    expect(buyerCreationResult({ RtnCode: 6160051, RtnMsg: 'first\r\nsecond' })).toEqual({
      ok: false,
      errors: ['first', 'second'],
    });
  });
});

describe('issueInvoiceResult', () => {
  test('B2C stores the API invoice number and the transferred date', () => {
    const result = issueInvoiceResult({
      response: { RtnCode: 1, InvoiceNo: 'AB11100099', InvoiceDate: '2025-01-06 23:00:00' },
      isB2b: false,
      now: new Date(Date.UTC(2030, 0, 1)),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.values).toEqual({
      l10n_tw_edi_ecpay_invoice_id: 'AB11100099',
      l10n_tw_edi_invoice_create_date: new Date(Date.UTC(2025, 0, 6, 15, 0, 0)),
      l10n_tw_edi_state: 'invoiced',
    });
    expect(result.message).toBe(
      'The invoice has been successfully sent to Ecpay with Ecpay invoice number AB11100099.',
    );
  });

  test('B2B stores the B2B invoice number and now', () => {
    const now = new Date(Date.UTC(2025, 0, 6, 15));
    const result = issueInvoiceResult({
      response: { RtnCode: 1, InvoiceNumber: 'AB11100099' },
      isB2b: true,
      now,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.values.l10n_tw_edi_invoice_create_date).toBe(now);
  });

  test('a failure returns the error lines', () => {
    expect(
      issueInvoiceResult({
        response: { RtnCode: 0, RtnMsg: 'Error' },
        isB2b: false,
        now: new Date(),
      }),
    ).toEqual({ ok: false, errors: ['Error'] });
  });
});

describe('queryInvoiceInfoGuard', () => {
  test('a missing related number is refused', () => {
    expect(queryInvoiceInfoGuard({ relatedNumber: false, invoiceName: 'INV/1' })).toBe(
      'The invoice: INV/1 has no related number',
    );
    expect(queryInvoiceInfoGuard({ relatedNumber: 'R', invoiceName: 'INV/1' })).toBeNull();
  });
});

describe('invoiceInfoResult', () => {
  test('B2B reads RtnData.Invalid_Status', () => {
    expect(
      invoiceInfoResult({
        response: { RtnCode: 1, RtnData: { Invalid_Status: '0' } },
        isB2b: true,
      }),
    ).toEqual({ ok: true, state: 'valid' });
    expect(
      invoiceInfoResult({
        response: { RtnCode: 1, RtnData: { Invalid_Status: '1' } },
        isB2b: true,
      }),
    ).toEqual({ ok: true, state: 'invalid' });
  });

  test('B2C reads IIS_Invalid_Status', () => {
    expect(
      invoiceInfoResult({ response: { RtnCode: 1, IIS_Invalid_Status: '0' }, isB2b: false }),
    ).toEqual({ ok: true, state: 'valid' });
    expect(
      invoiceInfoResult({ response: { RtnCode: 1, IIS_Invalid_Status: 1 }, isB2b: false }),
    ).toEqual({ ok: true, state: 'invalid' });
  });

  test('a failure returns the error lines', () => {
    expect(invoiceInfoResult({ response: { RtnCode: 0, RtnMsg: 'bad' }, isB2b: false })).toEqual({
      ok: false,
      errors: ['bad'],
    });
  });
});

describe('invoice invalidation', () => {
  test('guards', () => {
    expect(invalidateGuard({ ecpayInvoiceId: false })).toBe(
      'You cannot invalidate an invoice that was not sent to Ecpay.',
    );
    expect(invalidateGuard({ ecpayInvoiceId: 'AB1', ediState: 'invalid' })).toBe(
      'The invoice: AB1 has already been invalidated',
    );
    expect(invalidateGuard({ ecpayInvoiceId: 'AB1', ediState: 'valid' })).toBeNull();
  });

  test('result', () => {
    expect(invalidateResult({ RtnCode: 1 })).toEqual({ ok: true });
    expect(invalidateResult({ RtnCode: 0, RtnMsg: 'boom' })).toEqual({
      ok: false,
      error: 'Fail to invalidate invoice. Error message: boom',
    });
  });
});

describe('allowances', () => {
  test('the endpoint depends on B2B and the agreement type', () => {
    expect(allowanceEndpoint(false, 'online')).toBe('/AllowanceByCollegiate');
    expect(allowanceEndpoint(false, 'offline')).toBe('/Allowance');
    expect(allowanceEndpoint(true, 'online')).toBe('/Allowance');
    expect(allowanceEndpoint(false, false)).toBe('/Allowance');
  });

  test('B2B stores AllowanceNo only', () => {
    expect(
      allowanceResult({
        response: { RtnCode: 1, AllowanceNo: '20250106000000021' },
        isB2b: true,
        ecpayInvoiceId: 'AB1',
      }),
    ).toEqual({
      ok: true,
      values: { l10n_tw_edi_refund_invoice_number: '20250106000000021' },
      message: 'Ecpay invoice number AB1 has been issued allowance successfully.',
    });
  });

  test('B2C stores IA_Allow_No and the agreement state', () => {
    const online = allowanceResult({
      response: { RtnCode: 1, IA_Allow_No: '20250106000000021' },
      isB2b: false,
      agreementType: 'online',
      ecpayInvoiceId: 'AB1',
    });
    expect(online.ok && online.values).toEqual({
      l10n_tw_edi_refund_invoice_number: '20250106000000021',
      l10n_tw_edi_refund_state: 'to_be_agreed',
    });
    const offline = allowanceResult({
      response: { RtnCode: 1, IA_Allow_No: '20250106000000021' },
      isB2b: false,
      agreementType: 'offline',
      ecpayInvoiceId: 'AB1',
    });
    expect(offline.ok && offline.values.l10n_tw_edi_refund_state).toBe('agreed');
  });

  test('a failure returns the error message', () => {
    expect(allowanceResult({ response: { RtnCode: 0, RtnMsg: 'nope' }, isB2b: false })).toEqual({
      ok: false,
      error: 'Fail to issue allowance for ECpay invoice. Error message: nope',
    });
  });
});
