import { describe, expect, test } from 'bun:test';

import {
  E_INVOO_AUTHENTICATION_ERROR_MESSAGE,
  E_INVOO_REQUEST_ERROR_MESSAGE,
  E_INVOO_TOKEN_NOT_SET,
  EInvooAuthenticationError,
  EInvooRequestError,
  companySendPlan,
  invoiceSendDecision,
  invoiceSendErrorOutcome,
  methodoosTokenPreError,
  missingTokenErrorDocument,
} from '@odoo/addon-l10n-gr-edi-e-invoo-bridge';

describe('methodoosTokenPreError', () => {
  test('sale document without an API token', () => {
    expect(methodoosTokenPreError({ isSaleDocument: true, hasApiToken: false })).toEqual({
      key: 'l10n_gr_edi_missing_methodoos_token',
      entry: {
        message: E_INVOO_TOKEN_NOT_SET,
        action_text: 'View Settings',
        action: {
          name: 'Settings',
          type: 'ir.actions.act_url',
          target: 'self',
          url: '/odoo/settings#l10n_gr_edi_aade_settings',
        },
      },
    });
  });

  test('with a token or for a purchase document nothing is added', () => {
    expect(methodoosTokenPreError({ isSaleDocument: true, hasApiToken: true })).toBeNull();
    expect(methodoosTokenPreError({ isSaleDocument: false, hasApiToken: false })).toBeNull();
  });
});

describe('missingTokenErrorDocument', () => {
  test('error document payload', () => {
    expect(missingTokenErrorDocument()).toEqual({ error: E_INVOO_TOKEN_NOT_SET });
  });
});

describe('companySendPlan', () => {
  test('no token creates error documents and skips the company', () => {
    expect(companySendPlan(false)).toEqual({
      kind: 'error-documents',
      errorDocument: { error: E_INVOO_TOKEN_NOT_SET },
    });
  });

  test('a token sends the invoices', () => {
    expect(companySendPlan(true)).toEqual({ kind: 'send' });
  });
});

describe('invoiceSendDecision', () => {
  test('no submission is skipped', () => {
    expect(invoiceSendDecision({ kind: 'no-submission' })).toEqual({ action: 'skip' });
  });

  test('a result goes to the parent result handler', () => {
    const result = { upstream_status: 200, response: { success: true } };
    expect(invoiceSendDecision({ kind: 'issued', result })).toEqual({
      action: 'handle-result',
      result,
    });
  });

  test('an authentication error writes the document state', () => {
    expect(
      invoiceSendDecision({
        kind: 'authentication-error',
        message: E_INVOO_AUTHENTICATION_ERROR_MESSAGE,
      }),
    ).toEqual({
      action: 'write-document',
      values: { state: 'invoice_error', message: E_INVOO_AUTHENTICATION_ERROR_MESSAGE },
    });
  });

  test('a request error only sets the message', () => {
    expect(invoiceSendDecision({ kind: 'request-error', message: 'retry later' })).toEqual({
      action: 'write-document',
      values: { message: 'retry later' },
    });
  });
});

describe('invoiceSendErrorOutcome', () => {
  test('the authentication subclass is caught first', () => {
    expect(invoiceSendErrorOutcome(new EInvooAuthenticationError())).toEqual({
      kind: 'authentication-error',
      message: E_INVOO_AUTHENTICATION_ERROR_MESSAGE,
    });
  });

  test('the request parent keeps its message', () => {
    expect(invoiceSendErrorOutcome(new EInvooRequestError('network down'))).toEqual({
      kind: 'request-error',
      message: 'network down',
    });
    expect(invoiceSendErrorOutcome(new EInvooRequestError())).toEqual({
      kind: 'request-error',
      message: E_INVOO_REQUEST_ERROR_MESSAGE,
    });
  });
});
