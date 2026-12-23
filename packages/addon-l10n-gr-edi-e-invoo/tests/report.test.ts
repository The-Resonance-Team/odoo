import { describe, expect, test } from 'bun:test';

import {
  E_INVOO_PROVIDER_NAME,
  E_INVOO_PROVIDER_WEBSITE,
  E_INVOO_SOFTWARE_LICENSE,
  extraInvoiceReportValues,
  reportDocument,
  type ReportDocumentSnapshot,
} from '@odoo/addon-l10n-gr-edi-e-invoo';

function document(overrides: Partial<ReportDocumentSnapshot> = {}): ReportDocumentSnapshot {
  return {
    id: 1,
    datetime: '2024-01-01 12:00:00',
    state: 'invoice_sent',
    mydataMark: 'MARK',
    mydataClsMark: null,
    mydataUrl: 'https://mydata.example/verify',
    mydataUid: 'UID',
    mydataAuthenticationCode: 'AUTH',
    providerQrUrl: 'https://e-invoo.com/veriry/INVOICE-IDENTIFIER/PARENT-TOKEN',
    providerInvoiceIdentifier: 'INVOICE-IDENTIFIER',
    ...overrides,
  };
}

describe('reportDocument', () => {
  test('first sent document in recordset order', () => {
    const older = document({ id: 1, datetime: '2024-01-01 12:00:00' });
    const newer = document({ id: 2, datetime: '2024-01-02 12:00:00' });
    const fetched = document({ id: 3, datetime: '2024-01-03 12:00:00', state: 'bill_fetched' });
    expect(reportDocument([older, newer, fetched])).toEqual(newer);
  });

  test('bill_sent documents qualify, nothing else does', () => {
    expect(reportDocument([document({ state: 'bill_sent' })])?.state).toBe('bill_sent');
    expect(reportDocument([document({ state: 'invoice_error' })])).toBeNull();
    expect(reportDocument([])).toBeNull();
  });
});

describe('extraInvoiceReportValues', () => {
  test('provider-issued invoice values', () => {
    expect(extraInvoiceReportValues([document()])).toEqual({
      mydata_mark: 'MARK',
      mydata_cls_mark: null,
      mydata_uid: 'UID',
      mydata_authentication_code: 'AUTH',
      provider_invoice_identifier: 'INVOICE-IDENTIFIER',
      verification_url: 'https://e-invoo.com/veriry/INVOICE-IDENTIFIER/PARENT-TOKEN',
      provider_name: E_INVOO_PROVIDER_NAME,
      provider_website: E_INVOO_PROVIDER_WEBSITE,
      provider_software_license: E_INVOO_SOFTWARE_LICENSE,
      invoice_datetime: '2024-01-01 12:00:00',
      barcode_request: {
        barcode_type: 'QR',
        value: 'https://e-invoo.com/veriry/INVOICE-IDENTIFIER/PARENT-TOKEN',
        width: 180,
        height: 180,
        quiet: 0,
      },
    });
  });

  test('falls back to the AADE URL and keeps provider fields only when issued by the provider', () => {
    const values = extraInvoiceReportValues([
      document({ providerQrUrl: null, providerInvoiceIdentifier: null }),
    ]);
    expect(values.verification_url).toBe('https://mydata.example/verify');
    expect(values.provider_name).toBeUndefined();
    expect(values.invoice_datetime).toBeUndefined();
    expect(values.barcode_request?.value).toBe('https://mydata.example/verify');
  });

  test('no verification URL means no barcode', () => {
    const values = extraInvoiceReportValues([document({ providerQrUrl: null, mydataUrl: null })]);
    expect(values.verification_url).toBeNull();
    expect(values.barcode_request).toBeUndefined();
  });

  test('no sent document means no values', () => {
    expect(extraInvoiceReportValues([document({ state: 'invoice_error' })])).toEqual({});
    expect(extraInvoiceReportValues([])).toEqual({});
  });
});
