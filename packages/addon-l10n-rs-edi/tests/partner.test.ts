import { describe, expect, test } from 'bun:test';

import {
  PUBLIC_FUNDS_ID_ERROR,
  REGISTRATION_NUMBER_ERROR,
  RsEdiError,
  validatePublicFundsId,
  validateRegistrationNumber,
} from '../index';

// Odoo 20 source: odoo-old/addons/l10n_rs_edi/models/res_partner.py:19-31.

describe('_check_l10n_rs_edi_public_funds (res_partner.py:19-24)', () => {
  test('an empty value is valid', () => {
    validatePublicFundsId(null);
    validatePublicFundsId(undefined);
    validatePublicFundsId('');
  });

  test('five digits are valid and so is anything longer', () => {
    validatePublicFundsId('12345');
    // The field size=5 is a UI limit; the constraint only rejects < 5.
    validatePublicFundsId('123456');
  });

  test('a short or non-numeric value raises the Odoo message', () => {
    expect(() => validatePublicFundsId('1234')).toThrow(PUBLIC_FUNDS_ID_ERROR);
    expect(() => validatePublicFundsId('1234')).toThrow(
      'Public Funds ID(JBKJS) must be exactly five digits',
    );
    expect(() => validatePublicFundsId('12a45')).toThrow(PUBLIC_FUNDS_ID_ERROR);
    try {
      validatePublicFundsId('1234');
    } catch (error) {
      expect(error).toBeInstanceOf(RsEdiError);
      expect((error as RsEdiError).code).toBe('public-funds-id');
    }
  });
});

describe('_check_l10n_rs_edi_registration_number (res_partner.py:26-31)', () => {
  test('an empty, 8-digit or 13-digit value is valid', () => {
    validateRegistrationNumber(null);
    validateRegistrationNumber('');
    validateRegistrationNumber('12345678');
    validateRegistrationNumber('1234567890123');
  });

  test('another length or a non-numeric value raises the Odoo message', () => {
    expect(() => validateRegistrationNumber('1234567')).toThrow(REGISTRATION_NUMBER_ERROR);
    expect(() => validateRegistrationNumber('123456789012')).toThrow(
      'Customer identification number should be 8 or 13 digits',
    );
    expect(() => validateRegistrationNumber('1234567a')).toThrow(REGISTRATION_NUMBER_ERROR);
    try {
      validateRegistrationNumber('1234567');
    } catch (error) {
      expect(error).toBeInstanceOf(RsEdiError);
      expect((error as RsEdiError).code).toBe('registration-number');
    }
  });
});
