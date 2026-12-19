import { describe, expect, test } from 'bun:test';

import {
  PEPPOL_PHONE_ERROR,
  checkAccountPeppolPhoneNumber,
  computeAccountPeppolPhoneNumber,
  sanitizePeppolPhoneNumber,
} from '../index';

const valid = (number: string) => number === '+32483123456';

describe('Peppol phone numbers', () => {
  test('an empty number is accepted', () => {
    // res_company.py:129-131
    expect(sanitizePeppolPhoneNumber(null, valid)).toEqual({ ok: true, value: null });
    expect(sanitizePeppolPhoneNumber('', valid)).toEqual({ ok: true, value: null });
  });

  test('a missing + is added before validation', () => {
    // res_company.py:132-133
    expect(sanitizePeppolPhoneNumber('32483123456', valid)).toEqual({
      ok: true,
      value: '+32483123456',
    });
  });

  test('an invalid number returns the Odoo error text', () => {
    // res_company.py:117-119,134-136
    expect(sanitizePeppolPhoneNumber('+32123', valid)).toEqual({
      ok: false,
      error: PEPPOL_PHONE_ERROR,
    });
    expect(checkAccountPeppolPhoneNumber('+32123', valid)).toBe(PEPPOL_PHONE_ERROR);
    expect(checkAccountPeppolPhoneNumber(null, valid)).toBeNull();
  });

  test('the phone compute keeps the current value or a valid company phone', () => {
    // res_company.py:236-245
    expect(computeAccountPeppolPhoneNumber('+32999', '+32483123456', valid)).toBe('+32999');
    expect(computeAccountPeppolPhoneNumber(null, '+32483123456', valid)).toBe('+32483123456');
    expect(computeAccountPeppolPhoneNumber(null, '+32123', valid)).toBeNull();
    expect(computeAccountPeppolPhoneNumber(null, null, valid)).toBeNull();
  });
});
