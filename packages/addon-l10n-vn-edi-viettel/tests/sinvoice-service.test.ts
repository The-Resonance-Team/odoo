import { describe, expect, test } from 'bun:test';

import {
  authTokenRequest,
  cancelInvoiceRequest,
  cancelPaymentStatusRequest,
  createInvoiceRequest,
  customFields,
  customFieldsError,
  getCustomFieldsRequest,
  getInvoiceFileRequest,
  getAllInvoiceTemplatesRequest,
  invoiceFileRetryDelayMs,
  invoiceResult,
  invoiceTemplates,
  lookupInvoiceRequest,
  shouldRetryInvoiceFile,
  SINVOICE_API_URL,
  SINVOICE_AUTH_URL,
  sinvoiceContactError,
  updatePaymentStatusRequest,
} from '../index';

// Ported from odoo-old/addons/l10n_vn_edi_viettel/models/sinvoice_service.py
// (Odoo 20 @ 67611077d3ee).

const VAT = '0100109106-506';

describe('request builders (sinvoice_service.py:41-254)', () => {
  test('the auth request posts the credentials to the login URL', () => {
    expect(authTokenRequest('user', 'pass')).toEqual({
      method: 'POST',
      url: SINVOICE_AUTH_URL,
      jsonData: { username: 'user', password: 'pass' },
    });
  });

  test('create_invoice puts the VAT in the endpoint and the JSON as body', () => {
    const json = { generalInvoiceInfo: { templateCode: '1/001' } };
    expect(createInvoiceRequest(VAT, json)).toEqual({
      method: 'POST',
      url: `${SINVOICE_API_URL}InvoiceAPI/InvoiceWS/createInvoice/${VAT}`,
      jsonData: json,
    });
  });

  test('lookup_invoice sends form-encoded params', () => {
    expect(lookupInvoiceRequest(VAT, 'uuid-1')).toEqual({
      method: 'POST',
      url: `${SINVOICE_API_URL}InvoiceAPI/InvoiceWS/searchInvoiceByTransactionUuid`,
      params: { supplierTaxCode: VAT, transactionUuid: 'uuid-1' },
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;' },
    });
  });

  test('cancel_invoice keeps every param, nulls included', () => {
    expect(
      cancelInvoiceRequest({
        vat: VAT,
        templateCode: '1/001',
        invoiceNo: 'K24TUT01',
        issueDateMs: 1704067200000,
        reason: 'wrong price',
      }),
    ).toEqual({
      method: 'POST',
      url: `${SINVOICE_API_URL}InvoiceAPI/InvoiceWS/cancelTransactionInvoice`,
      params: {
        supplierTaxCode: VAT,
        templateCode: '1/001',
        invoiceNo: 'K24TUT01',
        strIssueDate: 1704067200000,
        additionalReferenceDesc: null,
        additionalReferenceDate: null,
        reasonDelete: 'wrong price',
      },
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;' },
    });
  });

  test('cancel_invoice passes the agreement document', () => {
    const request = cancelInvoiceRequest({
      vat: VAT,
      templateCode: '1/001',
      invoiceNo: 'K24TUT01',
      issueDateMs: 1,
      reason: 'r',
      agreementDesc: 'N/A',
      agreementDateMs: 2,
    });
    expect(request.params).toMatchObject({
      additionalReferenceDesc: 'N/A',
      additionalReferenceDate: 2,
    });
  });

  test('update_payment_status params', () => {
    expect(
      updatePaymentStatusRequest({
        vat: VAT,
        invoiceNo: 'K24TUT01',
        issueDateMs: 1,
        templateCode: '1/001',
      }).params,
    ).toEqual({
      supplierTaxCode: VAT,
      invoiceNo: 'K24TUT01',
      strIssueDate: 1,
      templateCode: '1/001',
    });
  });

  test('cancel_payment_status params', () => {
    expect(
      cancelPaymentStatusRequest({ vat: VAT, invoiceNo: 'K24TUT01', issueDateMs: 1 }).params,
    ).toEqual({ supplierTaxCode: VAT, invoiceNo: 'K24TUT01', strIssueDate: 1 });
  });

  test('get_invoice_file posts the file type', () => {
    expect(
      getInvoiceFileRequest({
        vat: VAT,
        templateCode: '1/001',
        invoiceNo: 'K24TUT01',
        fileType: 'ZIP',
      }).jsonData,
    ).toEqual({
      supplierTaxCode: VAT,
      templateCode: '1/001',
      invoiceNo: 'K24TUT01',
      fileType: 'ZIP',
    });
  });

  test('get_all_invoice_templates asks for all types as JSON', () => {
    expect(getAllInvoiceTemplatesRequest(VAT)).toMatchObject({
      method: 'POST',
      jsonData: { taxCode: VAT, invoiceType: 'all' },
      headers: { 'Content-Type': 'application/json' },
    });
  });

  test('get_custom_fields is a GET with query params', () => {
    expect(getCustomFieldsRequest(VAT, '1/001')).toMatchObject({
      method: 'GET',
      params: { taxCode: VAT, templateCode: '1/001' },
    });
  });
});

describe('response helpers (sinvoice_service.py:54-99, 233-254)', () => {
  test('a code or error becomes the contact message', () => {
    expect(sinvoiceContactError({ code: 'E1', data: 'bad token' })).toBe(
      'Error when contacting SInvoice: bad token.',
    );
    expect(sinvoiceContactError({ error: 'down' })).toBe('Error when contacting SInvoice: down.');
    expect(sinvoiceContactError({ data: 'ignored' })).toBeNull();
  });

  test('data falls back to error like Python or', () => {
    expect(sinvoiceContactError({ code: 'E1', data: '', error: 'fallback' })).toBe(
      'Error when contacting SInvoice: fallback.',
    );
  });

  test('the custom-fields endpoint uses errorCode and description', () => {
    expect(customFieldsError({ errorCode: 'E2', description: 'no template' })).toBe(
      'Error fetching custom fields from SInvoice: no template',
    );
    expect(customFieldsError({ code: 'E1' })).toBeNull();
  });

  test('result, template and customFields default to empty values', () => {
    expect(invoiceResult({ result: { invoiceNo: '1' } })).toEqual({ invoiceNo: '1' });
    expect(invoiceResult({})).toEqual({});
    expect(invoiceTemplates({ template: [{ invoiceSeri: 'C24TUT' }] })).toEqual([
      { invoiceSeri: 'C24TUT' },
    ]);
    expect(invoiceTemplates({})).toEqual([]);
    expect(customFields({ customFields: [{ name: 'x' }] })).toEqual([{ name: 'x' }]);
    expect(customFields({})).toEqual([]);
  });

  test('the file fetch retries while empty, at most three attempts', () => {
    expect(shouldRetryInvoiceFile({}, 1)).toBe(true);
    expect(shouldRetryInvoiceFile({}, 2)).toBe(true);
    expect(shouldRetryInvoiceFile({}, 3)).toBe(false);
    expect(shouldRetryInvoiceFile({ fileToBytes: 'abc' }, 1)).toBe(false);
    expect(invoiceFileRetryDelayMs(2)).toBe(250);
  });
});
