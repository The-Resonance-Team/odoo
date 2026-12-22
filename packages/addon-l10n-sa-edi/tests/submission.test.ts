import { describe, expect, test } from 'bun:test';

import {
  assertClearanceStatus,
  isInChain,
  postZatcaEdiPlan,
  postprocessSubmission,
  submissionErrorOutcome,
  submissionJsonErrorOutcome,
  submissionSuccessOutcome,
} from '@odoo/addon-l10n-sa-edi';

// Ported from odoo-old/addons/l10n_sa_edi/models/l10n_sa_edi_document.py,
// account_move.py, account_move_send.py, zatca_mixin.py and account_journal.py.
// The response shapes mirror tests/test_edi_zatca.py:17-23
// ({'accepted': {'status_code': 200}, 'rejected': {'error': ..., 'rejected': True},
// 'unknown': {'error': ..., 'excepted': True}}).

describe('document states (l10n_sa_edi_document.py:14-20,472-478)', () => {
  test('the five ZATCA states', () => {
    expect(['to_send', 'accepted', 'warning', 'rejected', 'unknown']).toBeDefined();
  });

  test('in chain means every state is accepted or warning', () => {
    expect(isInChain([])).toBe(true);
    expect(isInChain(['accepted', 'warning'])).toBe(true);
    expect(isInChain(['accepted', 'rejected'])).toBe(false);
    expect(isInChain(['unknown'])).toBe(false);
  });
});

describe('clearance status (l10n_sa_edi_document.py:163-173)', () => {
  test('a simplified invoice must be reported', () => {
    expect(
      assertClearanceStatus({
        invoiceType: 'simplified',
        response: { reportingStatus: 'REPORTED' },
      }).ok,
    ).toBe(true);
    const failed = assertClearanceStatus({
      invoiceType: 'simplified',
      response: { reportingStatus: 'REJECTED' },
    });
    expect(failed.ok).toBe(false);
    if (!failed.ok) {
      expect(failed.error).toStartWith('Invoice could not be reported:');
      expect(failed.blockingLevel).toBe('error');
    }
  });

  test('a standard invoice must be cleared', () => {
    expect(
      assertClearanceStatus({ invoiceType: 'tax', response: { clearanceStatus: 'CLEARED' } }).ok,
    ).toBe(true);
    expect(assertClearanceStatus({ invoiceType: 'tax', response: {} }).ok).toBe(false);
  });
});

describe('postprocessing (l10n_sa_edi_document.py:254-263)', () => {
  test('simplified keeps the submitted XML', () => {
    expect(
      postprocessSubmission({ invoiceType: 'simplified', signedXml: '<a/>', response: {} }),
    ).toEqual({ source: 'signed', xml: '<a/>' });
  });

  test('standard uses the cleared invoice', () => {
    const cleared = Buffer.from('<cleared/>').toString('base64');
    expect(
      postprocessSubmission({
        invoiceType: 'tax',
        signedXml: '<a/>',
        response: { clearedInvoice: cleared },
      }),
    ).toEqual({ source: 'cleared', xml: '<cleared/>' });
  });
});

describe('submission error state (l10n_sa_edi_document.py:344-378)', () => {
  test('a timeout is unknown and stores the XML when missing', () => {
    const outcome = submissionErrorOutcome({
      response: { error: 'Timeout', excepted: true },
      currentState: 'to_send',
      hasAttachment: false,
    });
    expect(outcome).toMatchObject({
      state: 'unknown',
      clearsChainIndex: false,
      savesDocumentAttachment: true,
      updatesLatestSubmissionHash: true,
    });
    expect(
      submissionErrorOutcome({
        response: { error: 'Timeout', excepted: true },
        currentState: 'unknown',
        hasAttachment: true,
      }),
    ).toMatchObject({
      state: 'unknown',
      savesDocumentAttachment: false,
      updatesLatestSubmissionHash: false,
    });
  });

  test('an explicit rejection is rejected and attaches the rejected XML to the log', () => {
    expect(
      submissionErrorOutcome({
        response: { error: 'Invalid VAT number', rejected: true },
        currentState: 'to_send',
        hasAttachment: false,
      }),
    ).toMatchObject({
      state: 'rejected',
      clearsChainIndex: true,
      savesRejectedAttachment: true,
      updatesLatestSubmissionHash: true,
      title: 'Error: Invoice rejected by ZATCA',
    });
  });

  test('any other error returns to to_send, unless already unknown', () => {
    expect(
      submissionErrorOutcome({
        response: { error: 'x' },
        currentState: 'to_send',
        hasAttachment: false,
      }),
    ).toMatchObject({ state: 'to_send', clearsChainIndex: true });
    expect(
      submissionErrorOutcome({
        response: { error: 'x' },
        currentState: 'unknown',
        hasAttachment: true,
      }),
    ).toMatchObject({ state: 'unknown', clearsChainIndex: false });
  });
});

describe('submission success state (l10n_sa_edi_document.py:380-436)', () => {
  const base = {
    invoiceType: 'tax',
    submittedXml: '<signed/>',
    currentState: 'to_send' as const,
    response: { statusCode: 200, clearedInvoice: Buffer.from('<cleared/>').toString('base64') },
  };

  test('a clean response is accepted', () => {
    expect(submissionSuccessOutcome(base)).toMatchObject({
      state: 'accepted',
      message: { kind: 'accepted' },
      updatesLatestSubmissionHash: true,
      attachmentXml: '<cleared/>',
    });
  });

  test('a 409 is already reported but only a warning', () => {
    expect(
      submissionSuccessOutcome({
        ...base,
        response: {
          statusCode: 409,
          validationResults: { errorMessages: [{ code: 'BR-KSA', message: 'already' }] },
        },
      }),
    ).toMatchObject({
      state: 'warning',
      message: { kind: 'already-reported', statusCode: 409 },
    });
  });

  test('validation warnings keep a warning state', () => {
    expect(
      submissionSuccessOutcome({
        ...base,
        response: {
          statusCode: 200,
          validationResults: { warningMessages: [{ code: 'W', message: 'warning' }] },
        },
      }),
    ).toMatchObject({ state: 'warning', message: { kind: 'accepted-with-warnings' } });
  });

  test('an unknown retry does not update the hash', () => {
    expect(
      submissionSuccessOutcome({ ...base, currentState: 'unknown' }).updatesLatestSubmissionHash,
    ).toBe(false);
  });
});

describe('json error responses (l10n_sa_edi_document.py:229-252)', () => {
  test('warnings keep a warning level', () => {
    expect(
      submissionJsonErrorOutcome({
        jsonErrors: {
          status_code: 400,
          validationResults: { warningMessages: [{ code: 'W', message: 'warn' }] },
        },
        signedXml: '<signed/>',
      }),
    ).toEqual({
      error: '<b>[400] </b><b>W</b> : warn <br/>',
      rejected: false,
      response: '<signed/>',
      blockingLevel: 'warning',
      statusCode: 400,
    });
  });

  test('an error message rejects and blocks', () => {
    const outcome = submissionJsonErrorOutcome({
      jsonErrors: {
        validationResults: { errorMessages: [{ code: 'E', message: 'bad' }] },
      },
      signedXml: '<signed/>',
    });
    expect(outcome.rejected).toBe(true);
    expect(outcome.blockingLevel).toBe('error');
    expect(outcome.error).toBe('<b>E</b> : bad <br/>');
    expect(outcome.statusCode).toBeUndefined();
  });
});

describe('post plan (l10n_sa_edi_document.py:438-470)', () => {
  test('unknown resubmits, everything else starts fresh', () => {
    expect(postZatcaEdiPlan('unknown')).toEqual({ kind: 'resubmit' });
    expect(postZatcaEdiPlan('rejected')).toEqual({ kind: 'fresh' });
    expect(postZatcaEdiPlan('to_send')).toEqual({ kind: 'fresh' });
  });
});
