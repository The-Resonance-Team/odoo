import { describe, expect, test } from 'bun:test';

import {
  MER_SERVER_URLS,
  MojEracunServiceError,
  buildMerCallParams,
  filterNewMerDocuments,
  limitMerDocuments,
  merEndpoint,
  merPaymentReportPlan,
  merServerUrl,
  merStatusWriteValues,
  parseMerInboxResponse,
  sliceMerDocuments,
  type MerEndpointType,
  type MerInboxDocument,
} from '@odoo/addon-l10n-hr-edi';

describe('MojEracun URL and endpoints', () => {
  test('the server URL follows the connection mode, demo is literally ???', () => {
    expect(merServerUrl('prod')).toBe('https://www.moj-eracun.hr');
    expect(merServerUrl('test')).toBe('https://demo.moj-eracun.hr');
    expect(merServerUrl('demo')).toBe('???');
    expect(MER_SERVER_URLS.demo).toBe('???');
  });

  test('endpoint paths match the Odoo table', () => {
    expect(merEndpoint('send')).toBe('/apis/v2/send');
    expect(merEndpoint('query_inbox')).toBe('/apis/v2/queryInbox');
    expect(merEndpoint('receive')).toBe('/apis/v2/receive');
    expect(merEndpoint('update_status')).toBe('/apis/v2/UpdateDokumentProcessStatus');
    expect(merEndpoint('query_status_inbox')).toBe('/apis/v2/queryDocumentProcessStatusInbox');
    expect(merEndpoint('query_status_outbox')).toBe('/apis/v2/queryDocumentProcessStatusOutbox');
    expect(merEndpoint('mark_paid')).toBe('/api/fiscalization/markPaid');
    expect(merEndpoint('reject')).toBe('/api/fiscalization/reject');
    expect(merEndpoint('fisc_outbox')).toBe('/api/fiscalization/statusOutbox');
    expect(merEndpoint('fisc_inbox')).toBe('/api/fiscalization/statusInbox');
  });

  test('notify_import embeds the electronic id', () => {
    expect(merEndpoint('notify_import', 3148006)).toBe('/apis/v2/notifyimport/3148006');
    expect(() => merEndpoint('notify_import')).toThrow();
  });

  test('an unknown endpoint raises the Odoo service error', () => {
    try {
      merEndpoint('bogus' as MerEndpointType);
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(MojEracunServiceError);
      expect((error as MojEracunServiceError).code).toBe('Invalid API endpoint');
    }
  });
});

describe('MojEracun request parameters', () => {
  test('credentials merge with parameters, which win, and falsy values drop', () => {
    expect(
      buildMerCallParams(
        {
          username: 'user',
          password: '',
          companyId: '12345678',
          companyBu: null,
          softwareId: 'Saodoo-001',
        },
        { File: 'xml', Username: 'override', Extra: 0 },
      ),
    ).toEqual({
      Username: 'override',
      CompanyId: '12345678',
      SoftwareId: 'Saodoo-001',
      File: 'xml',
    });
  });

  test('without parameters only the credentials remain', () => {
    expect(buildMerCallParams({ username: 'user', password: 'secret' })).toEqual({
      Username: 'user',
      Password: 'secret',
    });
  });
});

describe('MojEracun inbox response', () => {
  test('an empty list means no documents', () => {
    expect(parseMerInboxResponse([], 'Company')).toEqual({ documents: [] });
  });

  test('a list of documents is reversed like Odoo [::-1]', () => {
    expect(
      parseMerInboxResponse(
        [
          { ElectronicId: 1, StatusId: 20 },
          { ElectronicId: 2, StatusId: 30 },
        ],
        'Company',
      ),
    ).toEqual({
      documents: [
        { merDocumentEid: '2', merDocumentStatus: '30' },
        { merDocumentEid: '1', merDocumentStatus: '20' },
      ],
    });
  });

  test('a single valid document becomes a one-element list', () => {
    expect(parseMerInboxResponse({ ElectronicId: 9, StatusId: 40 }, 'Company')).toEqual({
      documents: [{ merDocumentEid: '9', merDocumentStatus: '40' }],
    });
  });

  test('invalid shapes return Odoo error messages', () => {
    const multiple = parseMerInboxResponse([{ ElectronicId: 1 }], 'Company');
    expect(multiple).toEqual({
      error: expect.stringContaining('Incorrect multiple document response format'),
    });
    const single = parseMerInboxResponse({ StatusId: 1 }, 'Company');
    expect(single).toEqual({
      error: expect.stringContaining('Incorrect single document response format'),
    });
    expect(parseMerInboxResponse('nope', 'Company')).toEqual({
      error: 'Incorrect response format while querying inbox for company: Company',
    });
  });

  test('batching triggers a retrigger only when documents exceed the job count', () => {
    const documents: MerInboxDocument[] = [
      { merDocumentEid: '1', merDocumentStatus: '20' },
      { merDocumentEid: '2', merDocumentStatus: '20' },
      { merDocumentEid: '3', merDocumentStatus: '20' },
    ];
    expect(limitMerDocuments(documents, 2)).toEqual({
      documents: documents.slice(0, 2),
      needRetrigger: true,
    });
    expect(limitMerDocuments(documents.slice(0, 2), 2).needRetrigger).toBe(false);
  });

  test('already stored electronic ids are filtered and the test slice applies', () => {
    const documents: MerInboxDocument[] = [
      { merDocumentEid: '1', merDocumentStatus: '20' },
      { merDocumentEid: '2', merDocumentStatus: '20' },
      { merDocumentEid: '3', merDocumentStatus: '20' },
    ];
    const fresh = filterNewMerDocuments(documents, new Set(['2']));
    expect(fresh.map((document) => document.merDocumentEid)).toEqual(['1', '3']);
    expect(sliceMerDocuments(fresh, [1, 2]).map((document) => document.merDocumentEid)).toEqual([
      '3',
    ]);
    expect(sliceMerDocuments(fresh).map((document) => document.merDocumentEid)).toEqual(['1', '3']);
  });
});

describe('MojEracun status values', () => {
  test('the status write keeps Python str() of every value', () => {
    expect(
      merStatusWriteValues(
        { StatusId: 40, DocumentProcessStatusId: 4 },
        {
          messages: [
            {
              status: 0,
              errorCode: 'S001',
              errorCodeDescription: 'System error',
              fiscalizationRequestId: 'req-1',
              businessStatusReason: null,
            },
          ],
          channelType: 1,
        },
      ),
    ).toEqual({
      mer_document_status: '40',
      business_document_status: '4',
      fiscalization_status: '0',
      fiscalization_error: 'S001 - System error',
      fiscalization_request: 'req-1',
      business_status_reason: 'None',
      fiscalization_channel_type: '1',
    });
  });

  test('missing values become None and no fiscal response adds no keys', () => {
    expect(merStatusWriteValues({ StatusId: null })).toEqual({
      mer_document_status: 'None',
      business_document_status: 'None',
    });
  });
});

describe('MojEracun payment reporting plan', () => {
  test('a partial payment reports status 3 and the unpaid delta', () => {
    expect(
      merPaymentReportPlan({
        paymentState: 'partial',
        amountTotal: 100,
        amountResidual: 40,
        paymentReportedAmount: 0,
      }),
    ).toEqual({
      stateToSet: '3',
      amountToReport: 60,
      shouldReport: true,
      reportedAmountAfter: 60,
    });
  });

  test('a paid move reports status 2', () => {
    expect(
      merPaymentReportPlan({
        paymentState: 'paid',
        amountTotal: 100,
        amountResidual: 0,
        paymentReportedAmount: 25,
      }).stateToSet,
    ).toBe('2');
  });

  test('another payment state or a zero delta is not reported', () => {
    expect(
      merPaymentReportPlan({
        paymentState: 'not_paid',
        amountTotal: 100,
        amountResidual: 100,
        paymentReportedAmount: 0,
      }).shouldReport,
    ).toBe(false);
    expect(
      merPaymentReportPlan({
        paymentState: 'paid',
        amountTotal: 100,
        amountResidual: 0,
        paymentReportedAmount: 100,
      }).shouldReport,
    ).toBe(false);
  });
});
