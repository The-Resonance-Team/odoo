import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_MINIMUM_PASSWORD_LENGTH,
  MINIMUM_PASSWORD_LENGTH_PARAMETER,
  PasswordPolicyError,
  checkPasswordPolicy,
  collectPasswordPolicyFailures,
  getPasswordPolicy,
  normalizeMinimumLength,
  passwordPolicyFailureMessage,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_password_policy/models/res_users.py,
// models/res_config_settings.py and data/defaults.xml. The addon has no test
// suite, so the values below are transcribed from that source.

describe('defaults', () => {
  test('the installed minimum length is 8', () => {
    expect(DEFAULT_MINIMUM_PASSWORD_LENGTH).toBe(8);
    expect(MINIMUM_PASSWORD_LENGTH_PARAMETER).toBe('auth_password_policy.minlength');
  });
});

describe('getPasswordPolicy', () => {
  test('returns the minimum length read from the parameter', () => {
    expect(getPasswordPolicy(DEFAULT_MINIMUM_PASSWORD_LENGTH)).toEqual({ minlength: 8 });
    expect(getPasswordPolicy(0)).toEqual({ minlength: 0 });
  });
});

describe('normalizeMinimumLength', () => {
  test('a negative or missing value becomes 0', () => {
    expect(normalizeMinimumLength(-3)).toBe(0);
    expect(normalizeMinimumLength(undefined)).toBe(0);
    expect(normalizeMinimumLength(null)).toBe(0);
    expect(normalizeMinimumLength(Number.NaN)).toBe(0);
  });

  test('a natural value is kept', () => {
    expect(normalizeMinimumLength(0)).toBe(0);
    expect(normalizeMinimumLength(8)).toBe(8);
  });
});

describe('collectPasswordPolicyFailures', () => {
  test('a short password gets the exact Odoo message', () => {
    expect(passwordPolicyFailureMessage(8, 3)).toBe(
      'Your password must contain at least 8 characters and only has 3.',
    );
    expect(collectPasswordPolicyFailures(['abc'], 8)).toEqual([
      'Your password must contain at least 8 characters and only has 3.',
    ]);
  });

  test('empty passwords are skipped and the minimum itself passes', () => {
    expect(
      collectPasswordPolicyFailures(['', null, undefined, 'abcdefgh', 'abcdefghi'], 8),
    ).toEqual([]);
  });

  test('each failing password is reported in order', () => {
    expect(collectPasswordPolicyFailures(['abc', 'abcd'], 8)).toEqual([
      'Your password must contain at least 8 characters and only has 3.',
      'Your password must contain at least 8 characters and only has 4.',
    ]);
  });

  test('a minimum of 0 disables the rule', () => {
    expect(collectPasswordPolicyFailures(['a', 'abc'], 0)).toEqual([]);
  });
});

describe('checkPasswordPolicy', () => {
  test('passing passwords do not throw', () => {
    expect(() => checkPasswordPolicy(['abcdefgh'], 8)).not.toThrow();
    expect(() => checkPasswordPolicy([], 8)).not.toThrow();
  });

  test('failures are joined with two newlines and a space', () => {
    try {
      checkPasswordPolicy(['abc', 'abcd'], 8);
      throw new Error('expected a PasswordPolicyError');
    } catch (error) {
      expect(error).toBeInstanceOf(PasswordPolicyError);
      expect(error).toBeInstanceOf(Error);
      const policyError = error as PasswordPolicyError;
      expect(policyError.name).toBe('PasswordPolicyError');
      expect(policyError.failures).toHaveLength(2);
      expect(policyError.message).toBe(
        'Your password must contain at least 8 characters and only has 3.\n\n Your password must contain at least 8 characters and only has 4.',
      );
    }
  });
});
