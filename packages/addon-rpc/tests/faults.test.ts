import { describe, expect, test } from 'bun:test';

import {
  RPC_FAULT_CODES,
  type RpcExceptionInfo,
  xmlrpcFaultForExceptionInt,
  xmlrpcFaultForExceptionString,
} from '../index';

// Odoo 20 source: odoo-old/addons/rpc/controllers/xmlrpc.py:21-29 (codes),
// :35-49 (int handler) and :52-69 (string handler).
// odoo/exceptions.py: AccessDenied, AccessError and MissingError are UserError
// subclasses, so the MRO decides which branch wins.

function exception(
  mro: readonly string[],
  message: string,
  extra: Partial<RpcExceptionInfo> = {},
): RpcExceptionInfo {
  return { mro, message, ...extra };
}

const OBJECT = ['Exception', 'BaseException', 'object'];
const USER_ERROR = ['UserError', ...OBJECT];
const ACCESS_ERROR = ['AccessError', ...USER_ERROR];
const ACCESS_DENIED = ['AccessDenied', ...USER_ERROR];
const MISSING_ERROR = ['MissingError', ...USER_ERROR];
const VALIDATION_ERROR = ['ValidationError', ...USER_ERROR];
const REDIRECT_WARNING = ['RedirectWarning', ...OBJECT];
const DATABASE_ERROR = ['OperationalError', 'DatabaseError', 'Error', ...OBJECT];

describe('RPC_FAULT_CODES', () => {
  test('keeps the client-visible numbering', () => {
    expect(RPC_FAULT_CODES).toEqual({
      clientError: 1,
      applicationError: 1,
      warning: 2,
      accessDenied: 3,
      accessError: 4,
    });
  });
});

describe('xmlrpcFaultForExceptionInt', () => {
  test('a redirect warning is a warning fault', () => {
    expect(xmlrpcFaultForExceptionInt(exception(REDIRECT_WARNING, 'redirect'))).toEqual({
      faultCode: 2,
      faultString: 'redirect',
    });
  });

  test('an access error is fault 4', () => {
    expect(xmlrpcFaultForExceptionInt(exception(ACCESS_ERROR, 'no read'))).toEqual({
      faultCode: 4,
      faultString: 'no read',
    });
  });

  test('an access denied is fault 3, not the user error branch', () => {
    expect(xmlrpcFaultForExceptionInt(exception(ACCESS_DENIED, 'bad password'))).toEqual({
      faultCode: 3,
      faultString: 'bad password',
    });
  });

  test('a user error is a warning fault', () => {
    expect(xmlrpcFaultForExceptionInt(exception(USER_ERROR, 'wrong state'))).toEqual({
      faultCode: 2,
      faultString: 'wrong state',
    });
  });

  test('a validation error is caught as a user error', () => {
    expect(xmlrpcFaultForExceptionInt(exception(VALIDATION_ERROR, 'constraint'))).toEqual({
      faultCode: 2,
      faultString: 'constraint',
    });
  });

  test('a missing error has no int branch and falls into user error', () => {
    expect(xmlrpcFaultForExceptionInt(exception(MISSING_ERROR, 'gone'))).toEqual({
      faultCode: 2,
      faultString: 'gone',
    });
  });

  test('anything else is an application error carrying the traceback', () => {
    expect(
      xmlrpcFaultForExceptionInt(
        exception(DATABASE_ERROR, 'boom', { formattedTraceback: 'Traceback...' }),
      ),
    ).toEqual({ faultCode: 1, faultString: 'Traceback...' });
  });
});

describe('xmlrpcFaultForExceptionString', () => {
  test('a redirect warning puts the class in the fault code', () => {
    expect(xmlrpcFaultForExceptionString(exception(REDIRECT_WARNING, 'redirect'))).toEqual({
      faultCode: 'warning -- Warning\n\nredirect',
      faultString: '',
    });
  });

  test('a missing error has its own branch in the legacy handler', () => {
    expect(xmlrpcFaultForExceptionString(exception(MISSING_ERROR, 'gone'))).toEqual({
      faultCode: 'warning -- MissingError\n\ngone',
      faultString: '',
    });
  });

  test('an access error is named', () => {
    expect(xmlrpcFaultForExceptionString(exception(ACCESS_ERROR, 'no read'))).toEqual({
      faultCode: 'warning -- AccessError\n\nno read',
      faultString: '',
    });
  });

  test('an access denied keeps AccessDenied as the code and the message as the string', () => {
    expect(xmlrpcFaultForExceptionString(exception(ACCESS_DENIED, 'bad password'))).toEqual({
      faultCode: 'AccessDenied',
      faultString: 'bad password',
    });
  });

  test('a user error is named', () => {
    expect(xmlrpcFaultForExceptionString(exception(USER_ERROR, 'wrong state'))).toEqual({
      faultCode: 'warning -- UserError\n\nwrong state',
      faultString: '',
    });
  });

  test('a validation error is caught as a user error', () => {
    expect(xmlrpcFaultForExceptionString(exception(VALIDATION_ERROR, 'constraint'))).toEqual({
      faultCode: 'warning -- UserError\n\nconstraint',
      faultString: '',
    });
  });

  test('anything else uses the unicode message and the traceback', () => {
    expect(
      xmlrpcFaultForExceptionString(
        exception(DATABASE_ERROR, 'boom', {
          unicodeMessage: 'boom',
          formattedTraceback: 'Traceback...',
        }),
      ),
    ).toEqual({ faultCode: 'boom', faultString: 'Traceback...' });
  });

  test('the unicode message falls back to the plain message', () => {
    expect(xmlrpcFaultForExceptionString(exception(DATABASE_ERROR, 'boom'))).toEqual({
      faultCode: 'boom',
      faultString: '',
    });
  });
});
