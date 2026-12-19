import { describe, expect, test } from 'bun:test';

import {
  AccountEdiProxyError,
  classifyResponseError,
  connectionErrorMessage,
  handleProxyResponse,
  INVALID_SIGNATURE_MESSAGE,
  urlErrorMessage,
  urlNotFoundMessage,
} from '../index';

// Odoo 20 source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_user.py.

describe('AccountEdiProxyError (account_edi_proxy_user.py:18-23)', () => {
  test('the exception text is the message or the code', () => {
    const withMessage = new AccountEdiProxyError('connection_error', 'boom');
    expect(withMessage.code).toBe('connection_error');
    expect(withMessage.serverMessage).toBe('boom');
    expect(withMessage.message).toBe('boom');

    const withoutMessage = new AccountEdiProxyError('no_such_user');
    expect(withoutMessage.serverMessage).toBe(false);
    expect(withoutMessage.message).toBe('no_such_user');
  });
});

describe('classifyResponseError (account_edi_proxy_user.py:125-135)', () => {
  test('404 names the missing url with curly quotes', () => {
    const error = classifyResponseError({ code: 404, message: 'Not Found' }, 'https://x/y');
    expect(error).toBeInstanceOf(AccountEdiProxyError);
    expect(error.code).toBe('connection_error');
    expect(error.serverMessage).toBe(
      'The url that this service tried to contact does not exist. The url was “https://x/y”',
    );
    expect(error.serverMessage).toBe(urlNotFoundMessage('https://x/y'));
  });

  test('the data message wins over the error message', () => {
    expect(
      classifyResponseError(
        { code: 500, message: 'generic', data: { message: 'precise' } },
        'https://x/y',
      ).serverMessage,
    ).toBe(urlErrorMessage('https://x/y', 'precise'));
    expect(classifyResponseError({ code: 500, message: 'generic' }, 'u').serverMessage).toBe(
      'The url that this service requested returned an error. The url it tried to contact was u. generic',
    );
  });

  test('both messages missing render Python None', () => {
    expect(classifyResponseError({ code: 500 }, 'u').serverMessage).toBe(
      'The url that this service requested returned an error. The url it tried to contact was u. None',
    );
  });

  test('the transport message has no trailing detail', () => {
    expect(connectionErrorMessage('https://x')).toBe(
      'The url that this service requested returned an error. The url it tried to contact was https://x',
    );
  });
});

describe('handleProxyResponse (account_edi_proxy_user.py:137-156)', () => {
  test('a plain result is returned and proxy_error is popped from a copy', () => {
    const response = { result: { ok: 1 } };
    expect(handleProxyResponse(response, 'u')).toEqual({ kind: 'result', result: { ok: 1 } });

    const withError = { result: { ok: 1, proxy_error: false } };
    expect(handleProxyResponse(withError, 'u')).toEqual({ kind: 'result', result: { ok: 1 } });
    expect(withError.result.proxy_error).toBe(false);
  });

  test('an empty proxy_error object is absent, like a falsy dict in Python', () => {
    expect(handleProxyResponse({ result: { ok: 1, proxy_error: {} } }, 'u')).toEqual({
      kind: 'result',
      result: { ok: 1 },
    });
  });

  test('refresh_token_expired asks for a renewal then an HMAC retry', () => {
    expect(
      handleProxyResponse({ result: { proxy_error: { code: 'refresh_token_expired' } } }, 'u'),
    ).toEqual({ kind: 'renew-token', retryAuthType: 'hmac' });
  });

  test('no_such_user deactivates the user and raises its message', () => {
    const outcome = handleProxyResponse(
      { result: { proxy_error: { code: 'no_such_user', message: 'gone' } } },
      'u',
    );
    expect(outcome.kind).toBe('error');
    if (outcome.kind !== 'error') return;
    expect(outcome.deactivateUser).toBe(true);
    expect(outcome.error.code).toBe('no_such_user');
    expect(outcome.error.serverMessage).toBe('gone');
  });

  test('invalid_signature uses the fixed text', () => {
    const outcome = handleProxyResponse(
      { result: { proxy_error: { code: 'invalid_signature', message: 'ignored' } } },
      'u',
    );
    expect(outcome.kind).toBe('error');
    if (outcome.kind !== 'error') return;
    expect(outcome.deactivateUser).toBe(false);
    expect(outcome.error.code).toBe('invalid_signature');
    expect(outcome.error.serverMessage).toBe(INVALID_SIGNATURE_MESSAGE);
  });

  test('any other code raises the code and the message or false', () => {
    const withMessage = handleProxyResponse(
      { result: { proxy_error: { code: 'unknown', message: 'oops' } } },
      'u',
    );
    expect(withMessage.kind).toBe('error');
    if (withMessage.kind !== 'error') return;
    expect(withMessage.error.code).toBe('unknown');
    expect(withMessage.error.serverMessage).toBe('oops');
    expect(withMessage.deactivateUser).toBe(false);

    const withoutMessage = handleProxyResponse(
      { result: { proxy_error: { code: 'unknown', message: '' } } },
      'u',
    );
    expect(withoutMessage.kind).toBe('error');
    if (withoutMessage.kind !== 'error') return;
    expect(withoutMessage.error.serverMessage).toBe(false);
    expect(withoutMessage.error.message).toBe('unknown');
  });

  test('a JSON-RPC error is a connection error', () => {
    const outcome = handleProxyResponse({ error: { code: 500, message: 'down' } }, 'u');
    expect(outcome.kind).toBe('error');
    if (outcome.kind !== 'error') return;
    expect(outcome.error.code).toBe('connection_error');
    expect(outcome.deactivateUser).toBe(false);
  });
});
