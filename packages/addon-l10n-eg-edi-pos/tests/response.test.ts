import { describe, expect, test } from 'bun:test';

import { flattenEtaError, planEtaResponse, planEtaSendStart } from '@odoo/addon-l10n-eg-edi-pos';

// Ported from odoo-old/addons/l10n_eg_edi_pos/models/pos_order.py:63-109,345-399
// and tests/test_send_flow.py (Odoo 20 @ 67611077d3ee).

describe('_l10n_eg_edi_pos_flatten_error (pos_order.py:390-399)', () => {
  test('strings pass through and nested values join with newlines', () => {
    expect(flattenEtaError('plain')).toBe('plain');
    expect(flattenEtaError({ code: 'E1', nested: { message: 'bad' } })).toBe('E1\nbad');
    expect(flattenEtaError(['first', ['second'], ''])).toBe('first\nsecond');
  });

  test('empty values are dropped like Python filter(None, ...)', () => {
    expect(flattenEtaError(null)).toBe('');
    expect(flattenEtaError(undefined)).toBe('');
    expect(flattenEtaError({})).toBe('');
    expect(flattenEtaError([])).toBe('');
    expect(flattenEtaError(false)).toBe('');
    expect(flattenEtaError(0)).toBe('');
  });

  test('other scalars use Python str()', () => {
    expect(flattenEtaError(42)).toBe('42');
    expect(flattenEtaError(true)).toBe('True');
    expect(flattenEtaError(1.5)).toBe('1.5');
    expect(flattenEtaError(Number.NaN)).toBe('nan');
  });
});

describe('_l10n_eg_edi_pos_postprocess_response (pos_order.py:345-388)', () => {
  const base = { receiptUuid: 'uuid-1', preprod: false, qrUrl: 'https://eta/qr' };

  test('a warning blocking level parks the order in to_send and clears the uuid', () => {
    // test_warning_blocking_level_keeps_state_to_send_and_clears_uuid
    expect(
      planEtaResponse({
        ...base,
        response: { error: 'Transient transport error', blocking_level: 'warning' },
      }),
    ).toEqual({
      outcome: 'error',
      errorMessage: 'Transient transport error',
      writes: {
        state: 'to_send',
        error: 'Transient transport error',
        uuid: '',
        toInvoice: false,
      },
      advanceChain: false,
    });
  });

  test('an error blocking level is a terminal error, suffixed in pre-production', () => {
    // test_error_blocking_level_yields_error_state_and_to_invoice_false
    const plan = planEtaResponse({
      ...base,
      preprod: true,
      response: { error: { message: 'Payload rejected' }, blocking_level: 'error' },
    });
    expect(plan.outcome).toBe('error');
    expect(plan.writes).toEqual({
      state: 'error_test',
      error: 'Payload rejected',
      uuid: '',
      toInvoice: false,
    });
  });

  test('a rejected document keeps the uuid and does not advance the chain', () => {
    // test_rejected_document_yields_rejected_state_with_uuid_retained
    const plan = planEtaResponse({
      ...base,
      preprod: true,
      response: {
        rejectedDocuments: [{ uuid: 'uuid-1', error: 'Bad VAT' }],
        acceptedDocuments: [],
      },
    });
    expect(plan.outcome).toBe('rejected');
    expect(plan.errorMessage).toBe('Bad VAT');
    expect(plan.writes).toEqual({
      state: 'rejected_test',
      error: 'Bad VAT',
      toInvoice: false,
    });
    expect('uuid' in plan.writes).toBe(false);
    expect(plan.advanceChain).toBe(false);
  });

  test('a rejection for another uuid is not this receipt', () => {
    const plan = planEtaResponse({
      ...base,
      response: { rejectedDocuments: [{ uuid: 'other', error: 'Bad VAT' }] },
    });
    expect(plan.outcome).toBe('error');
    expect(plan.errorMessage).toBe('Unexpected response from ETA.');
  });

  test('an accepted document advances the chain with submission id and QR', () => {
    // test_accepted_document_yields_sent_state_with_qr_and_chatter_attachment
    const plan = planEtaResponse({
      ...base,
      preprod: true,
      response: { acceptedDocuments: [{ uuid: 'uuid-1' }], submissionId: 'SUB-A' },
    });
    expect(plan).toEqual({
      outcome: 'accepted',
      errorMessage: '',
      writes: {
        state: 'sent_test',
        submissionUuid: 'SUB-A',
        error: '',
        qr: 'https://eta/qr',
      },
      advanceChain: true,
    });
  });

  test('an empty submission id becomes an empty string', () => {
    const plan = planEtaResponse({
      ...base,
      response: { acceptedDocuments: [{ uuid: 'uuid-1' }] },
    });
    expect(plan.writes.submissionUuid).toBe('');
  });

  test('an unknown response shape is an error', () => {
    // test_unknown_response_shape_yields_error_state
    const plan = planEtaResponse({ ...base, response: {} });
    expect(plan.outcome).toBe('error');
    expect(plan.errorMessage).toBe('Unexpected response from ETA.');
    expect(plan.writes).toEqual({
      state: 'error',
      error: 'Unexpected response from ETA.',
      uuid: '',
      toInvoice: false,
    });
  });
});

describe('_l10n_eg_edi_pos_send decisions (pos_order.py:63-109)', () => {
  const base = { preprod: true, receiptUuid: 'uuid-1', token: 'token', tokenError: '' };

  test('validation errors short-circuit to the error state', () => {
    // test_send_with_invalid_data_yields_error_state_and_skips_http
    expect(planEtaSendStart({ ...base, validationErrors: ['first', 'second'] })).toEqual({
      outcome: 'invalid',
      errorMessage: 'first\nsecond',
      writes: { state: 'error_test', error: 'first\nsecond', toInvoice: false },
      headerUuid: null,
      token: null,
    });
  });

  test('an authentication error is written as an error state', () => {
    expect(
      planEtaSendStart({ ...base, validationErrors: [], tokenError: 'invalid_client' }),
    ).toEqual({
      outcome: 'auth-error',
      errorMessage: 'invalid_client',
      writes: { state: 'error_test', error: 'invalid_client', toInvoice: false },
      headerUuid: null,
      token: null,
    });
  });

  test('a successful start submits with the uuid in the header', () => {
    expect(planEtaSendStart({ ...base, validationErrors: [], token: 'tk' })).toEqual({
      outcome: 'submit',
      errorMessage: '',
      writes: null,
      headerUuid: 'uuid-1',
      token: 'tk',
    });
  });

  test('an empty token error still submits, a whitespace one does not', () => {
    expect(planEtaSendStart({ ...base, validationErrors: [], tokenError: '' }).outcome).toBe(
      'submit',
    );
    expect(planEtaSendStart({ ...base, validationErrors: [], tokenError: ' ' }).outcome).toBe(
      'auth-error',
    );
  });
});
