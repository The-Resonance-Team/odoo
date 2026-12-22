import { describe, expect, test } from 'bun:test';

import {
  documentStateForResponse,
  hasRegistrationCsv,
  isDraftDisabled,
  isEdiRequired,
  moveSiiState,
  needsCancelRequest,
  requestCancelSendsSii,
  showResetToDraft,
  siiExtraEdiApplicability,
} from '../index';
import type { SiiDocumentSummary } from '../index';

const requirement = (overrides: Partial<Parameters<typeof isEdiRequired>[0]> = {}) => ({
  isInvoice: true,
  companyCountryCode: 'ES',
  taxAgency: 'aeat' as const,
  partnerCountryCode: 'ES',
  partnerStateCode: 'M',
  isPurchaseDocument: false,
  taxTypes: ['sujeto' as const],
  ...overrides,
});

describe('isEdiRequired', () => {
  test('requires an invoice, a Spanish company and a tax agency', () => {
    expect(isEdiRequired(requirement())).toBe(true);
    expect(isEdiRequired(requirement({ isInvoice: false }))).toBe(false);
    expect(isEdiRequired(requirement({ companyCountryCode: 'FR' }))).toBe(false);
    expect(isEdiRequired(requirement({ taxAgency: null }))).toBe(false);
  });

  test('purchase documents from outside the EU VAT area only when a Spanish tax is present', () => {
    const usBill = requirement({
      isPurchaseDocument: true,
      partnerCountryCode: 'US',
      partnerStateCode: null,
      taxTypes: [],
    });
    expect(isEdiRequired(usBill)).toBe(false);
    expect(isEdiRequired({ ...usBill, taxTypes: ['sujeto'] })).toBe(true);
    expect(isEdiRequired({ ...usBill, taxTypes: ['ignore'] })).toBe(false);
  });

  test('EU partners need no tax check, and Canary states are outside the EU VAT area', () => {
    expect(
      isEdiRequired(
        requirement({ isPurchaseDocument: true, partnerCountryCode: 'BE', taxTypes: [] }),
      ),
    ).toBe(true);
    expect(
      isEdiRequired(
        requirement({
          isPurchaseDocument: true,
          partnerCountryCode: 'ES',
          partnerStateCode: 'TF',
          taxTypes: [],
        }),
      ),
    ).toBe(false);
  });

  test('a partner without country is treated as EU', () => {
    expect(
      isEdiRequired(
        requirement({ isPurchaseDocument: true, partnerCountryCode: null, taxTypes: [] }),
      ),
    ).toBe(true);
  });
});

describe('send and cancel decisions', () => {
  test('needsCancelRequest', () => {
    expect(needsCancelRequest(true, 'sent')).toBe(true);
    expect(needsCancelRequest(true, 'to_cancel')).toBe(true);
    expect(needsCancelRequest(true, 'to_send')).toBe(false);
    expect(needsCancelRequest(false, 'sent')).toBe(false);
    expect(needsCancelRequest(true, null)).toBe(false);
  });

  test('showResetToDraft keeps the base value unless sent', () => {
    expect(showResetToDraft(true, 'sent', 'posted', false)).toBe(true);
    expect(showResetToDraft(true, 'accepted_with_errors', 'posted', false)).toBe(true);
    expect(showResetToDraft(true, 'to_send', 'posted', false)).toBe(false);
    expect(showResetToDraft(true, 'sent', 'draft', false)).toBe(false);
    expect(showResetToDraft(false, 'sent', 'posted', true)).toBe(true);
  });

  test('isDraftDisabled', () => {
    expect(isDraftDisabled(true, 'sent', true)).toBe(false);
    expect(isDraftDisabled(true, 'to_send', true)).toBe(true);
    expect(isDraftDisabled(false, 'sent', false)).toBe(false);
  });

  test('requestCancelSendsSii', () => {
    expect(requestCancelSendsSii(true, 'accepted_with_errors')).toBe(true);
    expect(requestCancelSendsSii(true, 'to_send')).toBe(false);
  });

  test('extra EDI applicability', () => {
    expect(siiExtraEdiApplicability(true, 'to_send')).toEqual({ sii: true, siiResend: false });
    expect(siiExtraEdiApplicability(true, 'sent')).toEqual({ sii: false, siiResend: true });
    expect(siiExtraEdiApplicability(true, 'accepted_with_errors')).toEqual({
      sii: false,
      siiResend: true,
    });
    expect(siiExtraEdiApplicability(false, 'to_send')).toEqual({ sii: false, siiResend: false });
  });

  test('hasRegistrationCsv', () => {
    expect(hasRegistrationCsv([{ csv: null }, { csv: 'ABC' }])).toBe(true);
    expect(hasRegistrationCsv([{}, { csv: '' }])).toBe(false);
  });
});

const doc = (
  id: number,
  state: SiiDocumentSummary['state'],
  createDate: string,
  extra: Partial<SiiDocumentSummary> = {},
): SiiDocumentSummary => ({
  id,
  state,
  createDate,
  ...extra,
});

describe('moveSiiState', () => {
  test('not required: no state and no document', () => {
    expect(moveSiiState(false, [doc(1, 'accepted', '2019-01-01')])).toEqual({
      state: null,
      lastDocumentId: null,
      csv: null,
      error: null,
    });
  });

  test('required without documents is to_send', () => {
    expect(moveSiiState(true, []).state).toBe('to_send');
  });

  test('an accepted latest document is shown as sent, with its CSV', () => {
    expect(moveSiiState(true, [doc(1, 'accepted', '2019-01-01', { csv: 'CSV-1' })])).toEqual({
      state: 'sent',
      lastDocumentId: 1,
      csv: 'CSV-1',
      error: null,
    });
  });

  test('the latest document wins by create date then id', () => {
    const documents = [
      doc(1, 'accepted', '2019-01-01', { csv: 'OLD' }),
      doc(3, 'to_send', '2019-01-02', { csv: 'LATEST', responseMessage: 'Retry' }),
      doc(2, 'cancelled', '2019-01-02'),
    ];
    expect(moveSiiState(true, documents)).toEqual({
      state: 'to_send',
      lastDocumentId: 3,
      csv: 'LATEST',
      error: 'Retry',
    });
  });
});

describe('documentStateForResponse', () => {
  test('accepted document is attached and posted as accepted', () => {
    expect(
      documentStateForResponse(
        { success: true, csv: 'CSV', responseMessage: 'Correcto' },
        'to_send',
        'posted',
      ),
    ).toEqual({
      state: 'accepted',
      csv: 'CSV',
      responseMessage: null,
      postMessage: 'The document was accepted by SII.',
      cancelMove: false,
      attachPayload: true,
      retry1117: false,
    });
  });

  test('accepted with errors keeps the message', () => {
    const update = documentStateForResponse(
      { success: true, acceptedWithErrors: true, responseMessage: 'Accepted with errors: X' },
      'to_send',
      'posted',
    );
    expect(update.state).toBe('accepted_with_errors');
    expect(update.responseMessage).toBe('Accepted with errors: X');
    expect(update.postMessage).toBe(
      'The document was accepted by SII with the following error: Accepted with errors: X',
    );
  });

  test('a cancelled document cancels a posted move', () => {
    const update = documentStateForResponse({ success: true, csv: 'CSV' }, 'to_cancel', 'posted');
    expect(update.state).toBe('cancelled');
    expect(update.cancelMove).toBe(true);
    expect(update.postMessage).toBe('The document was cancelled by SII.');
    expect(documentStateForResponse({ success: true }, 'to_cancel', 'draft').cancelMove).toBe(
      false,
    );
  });

  test('a rejected document keeps its state and records the message', () => {
    const update = documentStateForResponse(
      { success: false, responseMessage: '[1000] Bad' },
      'to_send',
      'posted',
    );
    expect(update.state).toBe('to_send');
    expect(update.responseMessage).toBe('[1000] Bad');
    expect(update.postMessage).toBe(
      'The document was rejected by SII with the following error: [1000] Bad',
    );
    expect(update.attachPayload).toBe(false);
  });

  test('error 1117 leaves everything for a retry', () => {
    expect(
      documentStateForResponse({ success: false, error1117: true }, 'to_send', 'posted'),
    ).toEqual({
      state: null,
      cancelMove: false,
      attachPayload: false,
      retry1117: true,
    });
  });
});
