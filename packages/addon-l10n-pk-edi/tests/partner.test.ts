import { describe, expect, test } from 'bun:test';

import {
  checkFbrCustomerStatus,
  checkVatRegistration,
  fbrCustomerStatusFromRegistrationType,
} from '@odoo/addon-l10n-pk-edi';

// res_partner.py:63-94 and res_company.py:66-80 (Odoo 20 @ 67611077d3ee).

describe('fbrCustomerStatusFromRegistrationType (res_partner.py:89-92)', () => {
  test('only the two FBR types map, the rest is not checked', () => {
    expect(fbrCustomerStatusFromRegistrationType('Registered')).toBe('registered');
    expect(fbrCustomerStatusFromRegistrationType('UNREGISTERED')).toBe('unregistered');
    expect(fbrCustomerStatusFromRegistrationType('none')).toBe('not_checked');
    expect(fbrCustomerStatusFromRegistrationType('')).toBe('not_checked');
    expect(fbrCustomerStatusFromRegistrationType(null)).toBe('not_checked');
  });
});

describe('checkFbrCustomerStatus (res_partner.py:78-94)', () => {
  test('no VAT or no response leaves not_checked without an error', () => {
    expect(
      checkFbrCustomerStatus({ vat: null, response: { REGISTRATION_TYPE: 'Registered' } }),
    ).toEqual({
      status: 'not_checked',
      error: null,
    });
    expect(checkFbrCustomerStatus({ vat: '1', response: null })).toEqual({
      status: 'not_checked',
      error: null,
    });
  });

  test('an error response returns the UserError message and writes nothing', () => {
    expect(checkFbrCustomerStatus({ vat: '1', response: { error: { message: 'Boom' } } })).toEqual({
      status: null,
      error: 'Boom',
    });
    expect(checkFbrCustomerStatus({ vat: '1', response: { error: {} } })).toEqual({
      status: 'not_checked',
      error: null,
    });
    // get('message', default) keeps an explicit None, printed like Python.
    expect(checkFbrCustomerStatus({ vat: '1', response: { error: { message: null } } })).toEqual({
      status: null,
      error: 'None',
    });
  });

  test('a successful response maps the FBR type', () => {
    expect(
      checkFbrCustomerStatus({ vat: '1', response: { REGISTRATION_TYPE: 'unregistered' } }),
    ).toEqual({ status: 'unregistered', error: null });
    expect(checkFbrCustomerStatus({ vat: '1', response: { REGISTRATION_TYPE: 'weird' } })).toEqual({
      status: 'not_checked',
      error: null,
    });
  });
});

describe('checkVatRegistration (res_company.py:66-80)', () => {
  test('registered is case-insensitive', () => {
    expect(checkVatRegistration({ REGISTRATION_TYPE: 'Registered' })).toEqual({
      registered: true,
      error: null,
    });
    expect(checkVatRegistration({ REGISTRATION_TYPE: 'Unregistered' })).toEqual({
      registered: false,
      error: null,
    });
    expect(checkVatRegistration({})).toEqual({ registered: false, error: null });
  });

  test('an error response returns its message', () => {
    expect(checkVatRegistration({ error: { message: 'Nope' } })).toEqual({
      registered: false,
      error: 'Nope',
    });
    expect(checkVatRegistration({ error: {} })).toEqual({ registered: false, error: null });
  });
});
