import { describe, expect, test } from 'bun:test';

import {
  ETA_DUMMY_SUBMISSION_ID,
  ETA_INVOICE_DUMMY_RESPONSE,
  ETA_INVOICE_SUBMISSION_STATES,
  ETA_SUBMISSION_STATE_LABELS,
  ETA_SUBMISSION_STATES,
  etaBarcodeUrl,
  etaCancelErrorMessage,
  etaHideResetToDraftButton,
  etaInvoiceLongId,
  etaInvoiceUuid,
  etaIsAcceptedOrTest,
  etaIsCancellableOnEta,
  etaIsLatestSubmission,
  etaLastSubmission,
  etaLongIdFromResponseJson,
  etaMergeResponseIntoDocument,
  etaPdfFetchError,
  etaQrCodeValue,
  etaResetToDraftValues,
  etaResponseForInvoice,
  etaSubmissionOutcome,
  etaSubmissionState,
} from '@odoo/addon-l10n-eg-edi-eta';

// Ported from odoo-old/addons/l10n_eg_edi_eta/models/account_move.py:59-98,
// 104-171,233-242,725-782,812-838 and models/eta_submission.py:15-64
// (Odoo 20 @ 67611077d3ee).
describe('submission states (eta_submission.py:6-11, account_move.py:12)', () => {
  test('the invoice states are the submission states plus to_send', () => {
    expect(ETA_SUBMISSION_STATES).toEqual(['accepted', 'rejected', 'test', 'cancel']);
    expect(ETA_INVOICE_SUBMISSION_STATES).toEqual([
      'accepted',
      'rejected',
      'test',
      'cancel',
      'to_send',
    ]);
    expect(ETA_SUBMISSION_STATE_LABELS.test).toBe('Accepted (Test)');
    expect(ETA_SUBMISSION_STATE_LABELS.cancel).toBe('Cancelled');
    expect(ETA_SUBMISSION_STATE_LABELS.to_send).toBe('To Send');
  });
});

describe('submission selection (eta_submission.py:27-30, account_move.py:69-86)', () => {
  test('the last submission wins', () => {
    expect(etaLastSubmission([])).toBeNull();
    expect(etaLastSubmission(['a', 'b'])).toBe('b');
    expect(etaIsLatestSubmission('b', ['a', 'b'])).toBe(true);
    expect(etaIsLatestSubmission('a', ['a', 'b'])).toBe(false);
    expect(etaIsLatestSubmission('a', [])).toBe(false);
  });

  test('the submission state falls back to to_send on a posted move', () => {
    expect(etaSubmissionState('accepted', 'posted')).toBe('accepted');
    expect(etaSubmissionState('rejected', 'posted')).toBe('rejected');
    expect(etaSubmissionState(null, 'posted')).toBe('to_send');
    expect(etaSubmissionState(undefined, 'draft')).toBeNull();
  });
});

describe('reset to draft (account_move.py:88-98)', () => {
  const base = {
    countryCode: 'EG',
    state: 'posted',
    apiMode: 'production',
    hasSubmissions: true,
    submissionState: 'accepted',
  };

  test('a sent production invoice cannot be reset', () => {
    expect(etaHideResetToDraftButton(base)).toBe(true);
  });

  test('a rejected invoice, another mode or another country keeps the button', () => {
    expect(etaHideResetToDraftButton({ ...base, submissionState: 'rejected' })).toBe(false);
    expect(etaHideResetToDraftButton({ ...base, apiMode: 'demo' })).toBe(false);
    expect(etaHideResetToDraftButton({ ...base, countryCode: 'US' })).toBe(false);
    expect(etaHideResetToDraftButton({ ...base, state: 'draft' })).toBe(false);
    expect(etaHideResetToDraftButton({ ...base, hasSubmissions: false })).toBe(false);
  });
});

describe('QR code (account_move.py:59-67,233-242)', () => {
  test('the share URL needs a UUID, a long id and a non-demo mode', () => {
    expect(
      etaQrCodeValue({
        uuid: 'U',
        longId: 'L',
        apiMode: 'production',
        invoiceDomain: 'https://invoicing.eta.gov.eg',
      }),
    ).toBe('https://invoicing.eta.gov.eg/documents/U/share/L');
    expect(
      etaQrCodeValue({ uuid: null, longId: 'L', apiMode: 'production', invoiceDomain: 'D' }),
    ).toBe('');
    expect(
      etaQrCodeValue({ uuid: 'U', longId: null, apiMode: 'production', invoiceDomain: 'D' }),
    ).toBe('');
    expect(etaQrCodeValue({ uuid: 'U', longId: 'L', apiMode: 'demo', invoiceDomain: 'D' })).toBe(
      '',
    );
  });

  test('the barcode URL exists only for accepted or test documents', () => {
    expect(etaBarcodeUrl('accepted', 'https://x/y?a=1&b=2')).toBe(
      '/report/barcode/?barcode_type=QR&value=https%3A%2F%2Fx%2Fy%3Fa%3D1%26b%3D2&width=130&height=130&quiet=0',
    );
    expect(etaBarcodeUrl('test', null)).toBe(
      '/report/barcode/?barcode_type=QR&value=&width=130&height=130&quiet=0',
    );
    expect(etaBarcodeUrl('to_send', 'X')).toBeNull();
    expect(etaBarcodeUrl('rejected', 'X')).toBeNull();
  });
});

describe('submission outcome (account_move.py:725-782)', () => {
  test('an accepted document is test outside production, accepted in it', () => {
    const response = { uuid: 'UUID', longId: 'LONG' };
    expect(
      etaSubmissionOutcome({
        response,
        submissionId: 'S',
        success: true,
        apiMode: 'production',
        invoiceName: 'INV/1',
      }),
    ).toEqual({
      state: 'accepted',
      message: 'Success: Invoice accepted by ETA.',
      etaDocumentUuid: 'UUID',
      etaDocumentLongid: 'LONG',
      etaJsonFilename: 'eta_request_response_json_INV/1',
      moveSubmissionState: 'accepted',
    });
    expect(
      etaSubmissionOutcome({
        response,
        submissionId: 'S',
        success: true,
        apiMode: 'preproduction',
        invoiceName: 'INV/1',
      }).moveSubmissionState,
    ).toBe('test');
  });

  test('a rejected document keeps the ETA error and unsets the signature', () => {
    const outcome = etaSubmissionOutcome({
      response: { error: { code: '400', message: 'bad request', details: 'detail' } },
      submissionId: 'S',
      success: false,
      apiMode: 'production',
      invoiceName: 'INV/1',
    });
    expect(outcome.state).toBe('rejected');
    expect(outcome.moveSubmissionState).toBe('rejected');
    expect(outcome.isSigned).toBe(false);
    expect(outcome.message).toContain('[400] bad request detail');
  });
});

describe('stored response helpers (eta_submission.py:53-64)', () => {
  test('the long id is read from the stored response', () => {
    expect(etaLongIdFromResponseJson('{"response":{"l10n_eg_long_id":"LONG"}}')).toBe('LONG');
    expect(etaLongIdFromResponseJson('{"response":{}}')).toBeNull();
    expect(etaLongIdFromResponseJson(null)).toBeNull();
  });
});

describe('move filters (account_move.py:104-171,812-838)', () => {
  test('cancel and PDF actions need an accepted or test posted EG move', () => {
    expect(
      etaIsAcceptedOrTest({ countryCode: 'EG', state: 'posted', submissionState: 'accepted' }),
    ).toBe(true);
    expect(
      etaIsAcceptedOrTest({ countryCode: 'EG', state: 'posted', submissionState: 'test' }),
    ).toBe(true);
    expect(
      etaIsAcceptedOrTest({ countryCode: 'EG', state: 'draft', submissionState: 'accepted' }),
    ).toBe(false);
    expect(
      etaIsAcceptedOrTest({ countryCode: 'US', state: 'posted', submissionState: 'accepted' }),
    ).toBe(false);
    expect(
      etaIsAcceptedOrTest({ countryCode: 'EG', state: 'posted', submissionState: 'to_send' }),
    ).toBe(false);
  });

  test('cancelling on ETA does not check the move state', () => {
    expect(etaIsCancellableOnEta({ countryCode: 'EG', submissionState: 'test' })).toBe(true);
    expect(etaIsCancellableOnEta({ countryCode: 'EG', submissionState: 'accepted' })).toBe(true);
    expect(etaIsCancellableOnEta({ countryCode: 'EG', submissionState: 'rejected' })).toBe(false);
    expect(etaIsCancellableOnEta({ countryCode: 'US', submissionState: 'accepted' })).toBe(false);
  });
});

describe('response handling and stored values (account_move.py:688-782,840-874,100-102)', () => {
  test('the accepted document wins over a rejected one with the same internal id', () => {
    const accepted = [{ internalId: 'INV/1', uuid: 'A' }];
    const rejected = [
      { internalId: 'INV/1', uuid: 'R' },
      { internalId: 'INV/2', uuid: 'R2' },
    ];
    expect(etaResponseForInvoice(accepted, rejected, 'INV/1')).toEqual({
      document: { internalId: 'INV/1', uuid: 'A' },
      success: true,
    });
    expect(etaResponseForInvoice([], rejected, 'INV/2')).toEqual({
      document: { internalId: 'INV/2', uuid: 'R2' },
      success: false,
    });
    expect(etaResponseForInvoice([], rejected, 'INV/3')).toBeNull();
  });

  test('the response is merged into the stored request document', () => {
    const merged = etaMergeResponseIntoDocument('{"request":{"a":1}}', { uuid: 'U' });
    expect(JSON.parse(merged)).toEqual({ request: { a: 1 }, response: { uuid: 'U' } });
  });

  test('the cancel error keeps Odoo message and typo', () => {
    expect(etaCancelErrorMessage({ code: '400', message: 'bad' })).toBe(
      'Error occured when trying to cancel invoice: [400] bad',
    );
  });

  test('PDF fetching is refused when any company is in demo mode', () => {
    expect(etaPdfFetchError(['production', 'preproduction'])).toBeNull();
    expect(etaPdfFetchError(['production', 'demo'])).toBe(
      "Cannot fetch PDF if the invoice company's ETA API mode is in Demo.",
    );
  });

  test('the last submission supplies the stored UUID and long id', () => {
    const submissions = [
      { state: 'rejected', etaDocumentUuid: 'U1', etaDocumentLongid: 'L1' },
      { state: 'accepted', etaDocumentUuid: 'U2', etaDocumentLongid: 'L2' },
    ];
    expect(etaInvoiceUuid(submissions)).toBe('U2');
    expect(etaInvoiceLongId(submissions)).toBe('L2');
    expect(etaInvoiceUuid([])).toBeNull();
    expect(etaInvoiceLongId([])).toBeNull();
  });

  test('resetting to draft unsets the signature', () => {
    expect(etaResetToDraftValues()).toEqual({ l10n_eg_is_signed: false });
  });

  test('the demo response constants', () => {
    expect(ETA_DUMMY_SUBMISSION_ID).toBe('TZRKK8MFZ CPSTW9XC YWBMKME10A BC123160 2681697');
    expect(ETA_INVOICE_DUMMY_RESPONSE).toEqual({
      uuid: 'TZRKK8MFZCPSTW9XCYWBMKME11',
      longId: 'TZRKK8MFZ CPSTW9XC YWBMKME10A BC123160 2681697',
    });
  });
});
