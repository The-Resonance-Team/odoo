import { describe, expect, test } from 'bun:test';

import {
  errorsFromProcessingResult,
  processTransactionResult,
  queryStatusFailureMessages,
  tokenExchangeFailureMessages,
  uploadFailureOutcome,
  uploadSuccessOutcome,
  type HuProcessingResult,
} from '@odoo/addon-l10n-hu-edi';

// Ported from odoo-old/addons/l10n_hu_edi/models/account_move.py:515-740
// (Odoo 20). Resulting states are the ones asserted in
// odoo-old/addons/l10n_hu_edi/tests/test_flows_mocked.py.

const result = (overrides: Partial<HuProcessingResult> = {}): HuProcessingResult => ({
  index: '1',
  invoice_status: 'DONE',
  business_validation_messages: [],
  technical_validation_messages: [],
  ...overrides,
});

describe('errorsFromProcessingResult (account_move.py:629-634)', () => {
  test('formats business messages then technical messages', () => {
    expect(
      errorsFromProcessingResult(
        result({
          business_validation_messages: [
            { validation_result_code: 'WARN', validation_error_code: 'CODE1', message: 'first' },
          ],
          technical_validation_messages: [
            { validation_result_code: 'ERROR', validation_error_code: 'CODE2', message: 'second' },
          ],
        }),
      ),
    ).toEqual(['(WARN) CODE1: first', '(ERROR) CODE2: second']);
  });

  test('missing optional fields become empty strings', () => {
    expect(errorsFromProcessingResult(result({ business_validation_messages: [{}] }))).toEqual([
      '() : ',
    ]);
  });
});

describe('_l10n_hu_edi_process_query_transaction_result (account_move.py:628-740)', () => {
  test('RECEIVED/PROCESSING/SAVED keep the invoice waiting', () => {
    for (const invoiceStatus of ['RECEIVED', 'PROCESSING', 'SAVED']) {
      expect(
        processTransactionResult({
          ediState: 'sent',
          processingResult: result({ invoice_status: invoiceStatus }),
        }),
      ).toMatchObject({
        state: 'sent',
        messages: {
          blockingLevel: 'warning',
          errorTitle: 'The invoice was received by the NAV, but has not been confirmed yet.',
        },
      });
      expect(
        processTransactionResult({
          ediState: 'send_timeout',
          processingResult: result({ invoice_status: invoiceStatus }),
        }),
      ).toMatchObject({
        state: 'sent',
      });
      expect(
        processTransactionResult({
          ediState: 'cancel_timeout',
          processingResult: result({ invoice_status: invoiceStatus }),
        }),
      ).toMatchObject({
        state: 'cancel_sent',
        messages: {
          errorTitle:
            'The annulment request was received by the NAV, but has not been confirmed yet.',
        },
      });
    }
    expect(
      processTransactionResult({
        ediState: 'confirmed',
        processingResult: result({ invoice_status: 'RECEIVED' }),
      }),
    ).toBeNull();
  });

  test('DONE without validation messages confirms the invoice', () => {
    expect(processTransactionResult({ ediState: 'sent', processingResult: result() })).toEqual({
      state: 'confirmed',
      messages: { errorTitle: 'The invoice was successfully accepted by the NAV.', errors: [] },
    });
  });

  test('DONE with validation messages confirms with warnings', () => {
    const outcome = processTransactionResult({
      ediState: 'sent',
      processingResult: result({
        technical_validation_messages: [
          { validation_result_code: 'WARN', validation_error_code: 'C', message: 'm' },
        ],
      }),
    });
    expect(outcome?.state).toBe('confirmed_warning');
    expect(outcome?.messages.blockingLevel).toBe('warning');
    expect(outcome?.messages.errors).toEqual(['(WARN) C: m']);
  });

  test('DONE annulment results', () => {
    const base = { ediState: 'cancel_sent', processingResult: result() };
    expect(processTransactionResult({ ...base, annulmentStatus: 'NOT_VERIFIABLE' })?.state).toBe(
      'confirmed_warning',
    );
    expect(
      processTransactionResult({ ...base, annulmentStatus: 'NOT_VERIFIABLE' })?.messages
        .blockingLevel,
    ).toBe('error');
    expect(
      processTransactionResult({ ...base, annulmentStatus: 'VERIFICATION_PENDING' }),
    ).toMatchObject({
      state: 'cancel_pending',
      messages: { blockingLevel: 'warning' },
    });
    expect(
      processTransactionResult({ ...base, annulmentStatus: 'VERIFICATION_REJECTED' })?.state,
    ).toBe('confirmed_warning');
    expect(processTransactionResult({ ...base, annulmentStatus: null })).toBeNull();
  });

  test('an approved annulment cancels the invoice or its whole chain', () => {
    const baseInvoice = processTransactionResult({
      ediState: 'cancel_pending',
      processingResult: result(),
      annulmentStatus: 'VERIFICATION_DONE',
    });
    expect(baseInvoice).toMatchObject({
      state: 'cancelled',
      chainIndex: 0,
      cancelMove: true,
      cancelScope: 'chain',
    });
    const modification = processTransactionResult({
      ediState: 'cancel_pending',
      processingResult: result(),
      annulmentStatus: 'VERIFICATION_DONE',
      isModification: true,
    });
    expect(modification?.cancelScope).toBe('self');
  });

  test('ABORTED rejects the invoice or the annulment', () => {
    expect(
      processTransactionResult({
        ediState: 'sent',
        processingResult: result({ invoice_status: 'ABORTED' }),
      }),
    ).toMatchObject({ state: 'rejected', chainIndex: 0, messages: { blockingLevel: 'error' } });
    expect(
      processTransactionResult({
        ediState: 'cancel_pending',
        processingResult: result({ invoice_status: 'ABORTED' }),
      }),
    ).toMatchObject({
      state: 'confirmed_warning',
      messages: { errorTitle: 'The cancellation request could not be performed.' },
    });
    expect(
      processTransactionResult({
        ediState: 'confirmed',
        processingResult: result({ invoice_status: 'ABORTED' }),
      }),
    ).toBeNull();
  });
});

describe('upload and query outcomes', () => {
  test('upload timeout and failure (account_move.py:515-578)', () => {
    expect(uploadFailureOutcome('timeout', ['t'])).toMatchObject({
      state: 'send_timeout',
      messages: { blockingLevel: 'warning' },
    });
    expect(uploadFailureOutcome(null, ['e'])).toMatchObject({
      state: 'rejected',
      chainIndex: 0,
      messages: { blockingLevel: 'error', errorTitle: 'Invoice submission failed.' },
    });
    expect(uploadSuccessOutcome()).toEqual({
      state: 'sent',
      messages: { errorTitle: 'Invoice submitted, waiting for response.', errors: [] },
    });
  });

  test('token exchange and query errors (account_move.py:517-528,593-626)', () => {
    expect(tokenExchangeFailureMessages(['bad'])).toEqual({
      errorTitle: 'Could not authenticate with NAV. Check your credentials and try again.',
      errors: ['bad'],
      blockingLevel: 'error',
    });
    expect(queryStatusFailureMessages('sent', ['e']).errorTitle).toBe(
      'The invoice was sent to the NAV, but there was an error querying its status.',
    );
    expect(queryStatusFailureMessages('cancel_sent', ['e']).errorTitle).toBe(
      'The annulment was sent to the NAV, but there was an error querying its status.',
    );
  });
});
