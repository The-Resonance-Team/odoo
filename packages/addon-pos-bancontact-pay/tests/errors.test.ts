import { describe, expect, test } from 'bun:test';

import {
  BancontactSignatureValidationError,
  HTTP_ERRORS,
  formatBancontactHttpError,
  resolveBancontactHttpError,
} from '../index';

describe('bancontact http errors (Odoo errors/http.py)', () => {
  test('maps known statuses to message and kind', () => {
    expect(HTTP_ERRORS[401]).toEqual({
      message: 'Authentication with Bancontact failed. Please verify your API key.',
      kind: 'AccessDenied',
    });
    expect(HTTP_ERRORS[404].kind).toBe('UserError');
    expect(HTTP_ERRORS[500].kind).toBe('AccessError');
    expect(HTTP_ERRORS[503].kind).toBe('AccessError');
  });

  test('formats error code suffix', () => {
    expect(formatBancontactHttpError(422, 'ABC', 'Boom')).toBe('Boom (ERR: 422 - ABC)');
    expect(formatBancontactHttpError(422, null, 'Boom')).toBe('Boom (ERR: 422)');
  });

  test('resolveBancontactHttpError reads JSON code and supports overrides', () => {
    expect(resolveBancontactHttpError(401, { code: 'X1' })).toEqual({
      status: 401,
      code: 'X1',
      kind: 'AccessDenied',
      message: 'Authentication with Bancontact failed. Please verify your API key. (ERR: 401 - X1)',
    });
    expect(resolveBancontactHttpError(200, {})).toBeNull();
    expect(
      resolveBancontactHttpError(
        422,
        { code: 'NOPE' },
        {
          422: { message: 'custom', kind: 'ValidationError' },
        },
      ),
    ).toEqual({
      status: 422,
      code: 'NOPE',
      kind: 'ValidationError',
      message: 'custom (ERR: 422 - NOPE)',
    });
  });

  test('signature validation error is a named Error', () => {
    const e = new BancontactSignatureValidationError('bad');
    expect(e).toBeInstanceOf(Error);
    expect(e.name).toBe('BancontactSignatureValidationError');
    expect(e.message).toBe('bad');
  });
});
