import { describe, expect, test } from 'bun:test';

import {
  checkCanUpdateStatus,
  documentDeletable,
  computeEdiState,
  getActiveDocument,
  highlightSendButton,
  isDueForStatusUpdate,
  invoiceSentError,
  isMyinvoisApplicable,
  needCancelRequest,
  parseValidationFields,
  showResetToDraftButton,
  stateCancelsInvoices,
  statusChangeMessage,
  statusUpdateReasonError,
  statusRetryAt,
  stripTimezone,
  submissionDocumentUpdate,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/myinvois_document.py and
// account_move.py (Odoo 20 @ 67611077d3ee).

describe('active document (myinvois_document.py:680-691)', () => {
  test('the first sent and not cancelled document, in model order', () => {
    const documents = [
      { id: 1, myinvoisState: 'cancelled' as const },
      { id: 2, myinvoisState: 'rejected' as const },
      { id: 3, myinvoisState: 'valid' as const },
    ];
    expect(getActiveDocument(documents)?.id).toBe(2);
    expect(getActiveDocument([])).toBeUndefined();
  });

  test('in-progress documents are included on demand', () => {
    const documents = [{ id: 1, myinvoisState: 'in_progress' as const }];
    expect(getActiveDocument(documents)).toBeUndefined();
    expect(getActiveDocument(documents, true)?.id).toBe(1);
  });
});

describe('invoice EDI state (account_move.py:61-73)', () => {
  test('the active state wins, then the first terminal one', () => {
    expect(computeEdiState({ activeState: 'valid', terminalStates: ['cancelled'] })).toBe('valid');
    expect(computeEdiState({ activeState: null, terminalStates: ['cancelled', 'invalid'] })).toBe(
      'cancelled',
    );
    expect(computeEdiState({ terminalStates: [] })).toBeNull();
  });
});

describe('applicability and buttons (account_move.py:81-124, 154-157)', () => {
  test('MyInvois applies to posted Malaysian invoices with a proxy', () => {
    const base = { isInvoice: true, moveState: 'posted', countryCode: 'MY', hasProxyUser: true };
    expect(isMyinvoisApplicable(base)).toBe(true);
    expect(isMyinvoisApplicable({ ...base, isInvoice: false })).toBe(false);
    expect(isMyinvoisApplicable({ ...base, moveState: 'draft' })).toBe(false);
    expect(isMyinvoisApplicable({ ...base, countryCode: 'US' })).toBe(false);
    expect(isMyinvoisApplicable({ ...base, hasProxyUser: false })).toBe(false);
  });

  test('the send button is highlighted only for valid documents, except rejected ones', () => {
    expect(
      highlightSendButton({ baseHighlight: true, isApplicable: true, ediState: 'valid' }),
    ).toBe(true);
    expect(
      highlightSendButton({ baseHighlight: true, isApplicable: true, ediState: 'in_progress' }),
    ).toBe(false);
    expect(
      highlightSendButton({ baseHighlight: true, isApplicable: true, ediState: 'rejected' }),
    ).toBe(true);
    expect(
      highlightSendButton({ baseHighlight: true, isApplicable: false, ediState: 'in_progress' }),
    ).toBe(true);
  });

  test('reset to draft is hidden while the validation is in progress', () => {
    expect(
      showResetToDraftButton({ baseShow: true, moveState: 'posted', ediState: 'in_progress' }),
    ).toBe(false);
    expect(showResetToDraftButton({ baseShow: true, moveState: 'posted', ediState: 'valid' })).toBe(
      true,
    );
    expect(
      showResetToDraftButton({ baseShow: true, moveState: 'draft', ediState: 'in_progress' }),
    ).toBe(true);
  });

  test('an active document also needs a cancel request', () => {
    expect(needCancelRequest({ baseNeed: false, hasActiveDocument: true })).toBe(true);
    expect(needCancelRequest({ baseNeed: true, hasActiveDocument: false })).toBe(true);
    expect(needCancelRequest({ baseNeed: false, hasActiveDocument: false })).toBe(false);
  });
});

describe('status update guard (myinvois_document.py:1243-1258)', () => {
  const now = new Date('2024-07-15T10:00:00Z');

  test('no validation time means no restriction', () => {
    expect(checkCanUpdateStatus({ now, state: 'in_progress' })).toEqual({ ok: true });
  });

  test('72 hours after validation is too late', () => {
    const tooOld = new Date('2024-07-12T09:59:59Z');
    expect(checkCanUpdateStatus({ validationTime: tooOld, now, state: 'valid' }).message).toContain(
      'It has been more than 72h since the document validation',
    );
    const exactly = new Date('2024-07-12T10:00:00Z');
    expect(checkCanUpdateStatus({ validationTime: exactly, now, state: 'valid' }).ok).toBe(false);
    const recent = new Date('2024-07-12T10:00:01Z');
    expect(checkCanUpdateStatus({ validationTime: recent, now, state: 'valid' }).ok).toBe(true);
  });

  test('only valid or rejected documents can change', () => {
    const recent = new Date('2024-07-15T09:00:00Z');
    expect(checkCanUpdateStatus({ validationTime: recent, now, state: 'in_progress' })).toEqual({
      ok: false,
      message: 'You can only change the state of a document in the valid or rejected states.',
    });
    expect(checkCanUpdateStatus({ validationTime: recent, now, state: 'rejected' }).ok).toBe(true);
  });
});

describe('submission result plan (myinvois_document.py:1001-1032)', () => {
  test('success stores the uuid and moves to in progress', () => {
    expect(submissionDocumentUpdate({ success: true, uuid: 'u1', submissionUid: 's1' })).toEqual({
      myinvoisExternalUuid: 'u1',
      myinvoisSubmissionUid: 's1',
      myinvoisState: 'in_progress',
    });
  });

  test('a failure is invalid and keeps the hash and retry values', () => {
    expect(
      submissionDocumentUpdate({
        success: false,
        submissionUid: 's1',
        errorDocumentHash: 'H',
        retryAt: '2024-07-15 10:10:00',
      }),
    ).toEqual({
      myinvoisExternalUuid: undefined,
      myinvoisSubmissionUid: 's1',
      myinvoisState: 'invalid',
      myinvoisErrorDocumentHash: 'H',
      myinvoisRetryAt: '2024-07-15 10:10:00',
    });
  });

  test('a failure without a hash keeps the previous ones', () => {
    const update = submissionDocumentUpdate({ success: false, submissionUid: 's1' });
    expect(update).not.toHaveProperty('myinvoisErrorDocumentHash');
    expect(update).not.toHaveProperty('myinvoisRetryAt');
  });
});

describe('status retry and messages (myinvois_document.py:1128-1145)', () => {
  const now = new Date('2024-07-15T10:00:00Z');

  test('a valid document (or a newly valid one) is retried in an hour', () => {
    expect(statusRetryAt({ now, currentState: 'valid', newStatus: 'valid' })?.toISOString()).toBe(
      '2024-07-15T11:00:00.000Z',
    );
    expect(
      statusRetryAt({ now, currentState: 'in_progress', newStatus: 'valid' })?.toISOString(),
    ).toBe('2024-07-15T11:00:00.000Z');
    expect(
      statusRetryAt({ now, currentState: 'in_progress', newStatus: 'in_progress' }),
    ).toBeNull();
  });

  test('the reason message wins, then the invalid fallback', () => {
    expect(statusChangeMessage({ status: 'rejected', reason: 'Wrong address' })).toBe(
      'The MyInvois platform returned a "rejected" status for this document for reason: Wrong address',
    );
    expect(statusChangeMessage({ status: 'invalid' })).toContain(
      'did not return a specific reason',
    );
    expect(statusChangeMessage({ status: 'valid' })).toBeNull();
  });
});

describe('state side effects and validation fields (myinvois_document.py:1322-1360)', () => {
  test('invalid and cancelled states cancel the invoices', () => {
    expect(stateCancelsInvoices('invalid')).toBe(true);
    expect(stateCancelsInvoices('cancelled')).toBe(true);
    expect(stateCancelsInvoices('valid')).toBe(false);
    expect(stateCancelsInvoices('rejected')).toBe(false);
  });

  test('a valid document stores its validation time and long id', () => {
    expect(
      parseValidationFields({
        state: 'valid',
        validDatetime: '2024-07-15T05:00:00Z',
        longId: '123-789-654',
      }),
    ).toEqual({ validationTime: '2024-07-15 05:00:00', documentLongId: '123-789-654' });
    expect(
      parseValidationFields({ state: 'in_progress', validDatetime: '2024-07-15T05:00:00Z' }),
    ).toBeNull();
    expect(parseValidationFields({ state: 'valid', validDatetime: '' })).toBeNull();
  });

  test('the timezone is dropped without conversion, as in Odoo', () => {
    expect(stripTimezone('2024-07-15T13:15:10+08:00')).toBe('2024-07-15 13:15:10');
    expect(stripTimezone('2024-07-15T05:00:00Z')).toBe('2024-07-15 05:00:00');
    expect(stripTimezone('not a date')).toBe('not a date');
  });
});

describe('cron due predicate (myinvois_document.py:1398-1424)', () => {
  const now = new Date('2024-07-15T10:00:00Z');
  const recent = new Date('2024-07-15T09:00:00Z');

  test('in-progress and unset documents are always due', () => {
    expect(isDueForStatusUpdate({ state: 'in_progress', now })).toBe(true);
    expect(isDueForStatusUpdate({ now })).toBe(true);
  });

  test('valid documents are due for 74h while the retry time is unset or past', () => {
    expect(isDueForStatusUpdate({ state: 'valid', validationTime: recent, now })).toBe(true);
    expect(
      isDueForStatusUpdate({
        state: 'valid',
        validationTime: recent,
        retryAt: new Date('2024-07-15T09:30:00Z'),
        now,
      }),
    ).toBe(true);
    expect(
      isDueForStatusUpdate({
        state: 'valid',
        validationTime: recent,
        retryAt: new Date('2024-07-15T10:30:00Z'),
        now,
      }),
    ).toBe(false);
    expect(
      isDueForStatusUpdate({
        state: 'valid',
        validationTime: new Date('2024-07-12T07:00:00Z'),
        now,
      }),
    ).toBe(false);
  });

  test('other final states are not due', () => {
    expect(isDueForStatusUpdate({ state: 'rejected', now })).toBe(false);
    expect(isDueForStatusUpdate({ state: 'invalid', now })).toBe(false);
    expect(isDueForStatusUpdate({ state: 'cancelled', now })).toBe(false);
  });
});

describe('guards (myinvois_document.py:335-341, account_move.py:174-183, wizard:26-31)', () => {
  test('active documents cannot be deleted', () => {
    expect(documentDeletable('in_progress')).toBe(false);
    expect(documentDeletable('valid')).toBe(false);
    expect(documentDeletable('rejected')).toBe(false);
    expect(documentDeletable('invalid')).toBe(true);
    expect(documentDeletable('cancelled')).toBe(true);
    expect(documentDeletable(null)).toBe(true);
  });

  test('an invoice being validated cannot be sent by email', () => {
    expect(invoiceSentError('in_progress')).toBe(
      'You cannot send invoices that are currently being validated.\nPlease wait for the validation to complete.',
    );
    expect(invoiceSentError('valid')).toBeNull();
    expect(invoiceSentError(null)).toBeNull();
  });

  test('a status update needs a non-blank reason', () => {
    expect(statusUpdateReasonError('Wrong address')).toBeNull();
    expect(statusUpdateReasonError('   ')).toBe(
      'You must provide a reason for updating the document.',
    );
    expect(statusUpdateReasonError(null)).toBe(
      'You must provide a reason for updating the document.',
    );
  });
});
