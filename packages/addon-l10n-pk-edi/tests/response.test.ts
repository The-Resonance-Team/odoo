import { describe, expect, test } from 'bun:test';

import {
  composePkErrorResponse,
  escapePkHtml,
  iapErrorCode,
  mapIapError,
  parsePkResponse,
  pkResponseMessage,
  pkResponseOutcome,
  pkSendErrorPayload,
} from '@odoo/addon-l10n-pk-edi';

// iap_account.py:14-21 and :42-89, account_move.py:334-346,
// account_move_send.py:63-70 (Odoo 20 @ 67611077d3ee).

describe('parsePkResponse (iap_account.py:42-89)', () => {
  test('an accepted invoice has no parsed result', () => {
    expect(parsePkResponse({})).toBeNull();
    expect(parsePkResponse({ validationResponse: { status: 'Valid' } })).toBeNull();
    // An empty dict is falsy in Python.
    expect(parsePkResponse({ validationResponse: {} })).toBeNull();
    expect(parsePkResponse({ error: {} })).toBeNull();
  });

  test('a transport error prefers the FBR validation detail per line', () => {
    const parsed = parsePkResponse({
      error: {
        code: 'E1',
        validationResponse: {
          status: 'Invalid',
          error: 'Bad invoice',
          invoiceStatuses: [{ itemSNo: 1, error: 'Bad line' }, { itemSNo: 2 }],
        },
      },
    });
    expect(parsed?.status).toBe('failed');
    expect(parsed?.errors).toEqual(['Bad invoice', 'Line 1 Bad line']);
    expect(parsed?.errorResponse).toEqual({
      error: { code: 'E1', message: 'Bad invoice\nLine 1 Bad line' },
    });
  });

  test('a transport error falls back to the fault description, then the message', () => {
    const fault = parsePkResponse({
      error: { message: 'generic', fault: { description: 'specific' } },
    });
    expect(fault?.errors).toEqual(['specific']);
    expect(fault?.errorResponse.error.code).toBe('SERVER_ERROR');

    const message = parsePkResponse({ error: { message: 'only message' } });
    expect(message?.errors).toEqual(['only message']);
  });

  test('a missing item serial prints like Python str(None)', () => {
    const parsed = parsePkResponse({
      error: { validationResponse: { status: 'Invalid', invoiceStatuses: [{ error: 'x' }] } },
    });
    expect(parsed?.errors).toEqual(['Line None x']);
  });

  test('a business validation error collects its code and invoice statuses', () => {
    const parsed = parsePkResponse({
      validationResponse: {
        status: 'Invalid',
        errorCode: 'E9',
        invoiceStatuses: [{ error: 'first' }, { error: 'second' }],
      },
    });
    expect(parsed?.errors).toEqual(['E9', 'first', 'second']);
    expect(parsed?.errorResponse.error.code).toBe('VALIDATION_ERROR');
    expect(parsed?.errorResponse.error.message).toBe('E9\nfirst\nsecond');
  });

  test('the error text wins over the error code', () => {
    const parsed = parsePkResponse({
      validationResponse: { status: 'Invalid', error: 'Boom', errorCode: 'E9' },
    });
    expect(parsed?.errors).toEqual(['Boom']);
  });

  test('a rejection without details gets the fixed message', () => {
    const parsed = parsePkResponse({ validationResponse: { status: 'Invalid' } });
    expect(parsed?.errors).toEqual([
      'The FBR service rejected the invoice without giving a reason.',
    ]);
  });
});

describe('message formatting (account_move.py:334-346)', () => {
  test('markupsafe escaping', () => {
    expect(escapePkHtml(`<b>&"'`)).toBe('&lt;b&gt;&amp;&#34;&#39;');
  });

  test('each error is an escaped bullet joined by <br/>', () => {
    expect(pkResponseMessage(['<a>', 'plain'])).toBe(
      '<span class="text-danger">- &lt;a&gt;<br/>- plain</span>',
    );
  });

  test('the outcome carries the status, message and error response', () => {
    const parsed = parsePkResponse({ validationResponse: { status: 'Invalid' } });
    expect(pkResponseOutcome(parsed)).toEqual({
      status: 'failed',
      message:
        '<span class="text-danger">- The FBR service rejected the invoice without giving a reason.</span>',
      errorResponse: {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'The FBR service rejected the invoice without giving a reason.',
        },
      },
    });
    expect(pkResponseOutcome(null)).toBeNull();
  });
});

describe('IAP error mapping (iap_account.py:14-21 and :118-125)', () => {
  test('the code is code or message, with a raw string normalized first', () => {
    expect(iapErrorCode({ code: 'x', message: 'y' })).toBe('x');
    expect(iapErrorCode({ message: 'y' })).toBe('y');
    expect(iapErrorCode('z')).toBe('z');
    expect(iapErrorCode(null)).toBe('');
  });

  test('a known code becomes an uppercased error response', () => {
    expect(mapIapError({ code: 'not_enterprise' })).toEqual({
      error: {
        code: 'NOT_ENTERPRISE',
        message: 'You do not have an Odoo Enterprise subscription.',
      },
    });
    expect(mapIapError('limit_call_reached')?.error.code).toBe('LIMIT_CALL_REACHED');
  });

  test('an unknown code leaves the original result alone', () => {
    expect(mapIapError({ code: 'unknown' })).toBeNull();
    expect(mapIapError(null)).toBeNull();
  });
});

describe('pkSendErrorPayload (account_move_send.py:63-70)', () => {
  test('the stripped non-empty lines of the message', () => {
    expect(pkSendErrorPayload(composePkErrorResponse('X', ' first \n\n second \n '))).toEqual({
      errorTitle: 'Error while sending e-invoice to government:',
      errors: ['first', 'second'],
    });
  });

  test('the message is stringified', () => {
    expect(composePkErrorResponse(1, 'x').error).toEqual({ code: 1, message: 'x' });
  });
});
