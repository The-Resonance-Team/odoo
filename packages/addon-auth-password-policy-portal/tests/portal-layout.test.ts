import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_PASSWORD_MINIMUM_LENGTH,
  PASSWORD_MINIMUM_LENGTH_KEY,
  PASSWORD_MINIMUM_LENGTH_PARAM,
  parseOdooConfigInt,
  preparePortalLayoutValues,
  readPasswordMinimumLength,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_password_policy_portal/controllers.py
//   _prepare_portal_layout_values :7-10
//   ir.config_parameter.get_int: odoo-old/odoo/addons/base/models/ir_config_parameter.py:108-113
// The addon has no tests; expected values are transcribed from the source.

describe('config parameter constants (controllers.py:9)', () => {
  test('the portal reads auth_password_policy.minlength into password_minimum_length', () => {
    expect(PASSWORD_MINIMUM_LENGTH_PARAM).toBe('auth_password_policy.minlength');
    expect(PASSWORD_MINIMUM_LENGTH_KEY).toBe('password_minimum_length');
    expect(DEFAULT_PASSWORD_MINIMUM_LENGTH).toBe(0);
  });
});

describe('parseOdooConfigInt (ir.config_parameter.get_int)', () => {
  test('a plain integer is converted', () => {
    expect(parseOdooConfigInt('8')).toBe(8);
    expect(parseOdooConfigInt('0')).toBe(0);
    expect(parseOdooConfigInt('-3')).toBe(-3);
  });

  test('Python int() ignores surrounding whitespace and accepts a sign', () => {
    expect(parseOdooConfigInt(' 8 ')).toBe(8);
    expect(parseOdooConfigInt('+8')).toBe(8);
    expect(parseOdooConfigInt('\n12\t')).toBe(12);
  });

  test('Python int() accepts single underscores between digits', () => {
    expect(parseOdooConfigInt('1_000')).toBe(1000);
    expect(parseOdooConfigInt('0_1')).toBe(1);
  });

  test('a missing or null value uses the default', () => {
    expect(parseOdooConfigInt(null)).toBe(0);
    expect(parseOdooConfigInt(undefined)).toBe(0);
    expect(parseOdooConfigInt(null, 5)).toBe(5);
  });

  test('an invalid value uses the default instead of raising', () => {
    expect(parseOdooConfigInt('')).toBe(0);
    expect(parseOdooConfigInt('abc')).toBe(0);
    expect(parseOdooConfigInt('8.0')).toBe(0);
    expect(parseOdooConfigInt('8abc')).toBe(0);
    expect(parseOdooConfigInt('_8')).toBe(0);
    expect(parseOdooConfigInt('1__0')).toBe(0);
    expect(parseOdooConfigInt('8_')).toBe(0);
    expect(parseOdooConfigInt('abc', 5)).toBe(5);
  });
});

describe('readPasswordMinimumLength (controllers.py:9)', () => {
  test('the configured minimum length is read', () => {
    expect(readPasswordMinimumLength('8')).toBe(8);
  });

  test('an unset or invalid parameter reads as 0', () => {
    expect(readPasswordMinimumLength(null)).toBe(0);
    expect(readPasswordMinimumLength('')).toBe(0);
    expect(readPasswordMinimumLength('not a number')).toBe(0);
  });
});

describe('preparePortalLayoutValues (_prepare_portal_layout_values)', () => {
  test('adds password_minimum_length to the inherited values', () => {
    expect(preparePortalLayoutValues({ page_name: 'my_account' }, 8)).toEqual({
      page_name: 'my_account',
      password_minimum_length: 8,
    });
  });

  test('overwrites an existing value, as the override assigns unconditionally', () => {
    expect(
      preparePortalLayoutValues({ password_minimum_length: 4, page_name: 'my_home' }, 8),
    ).toEqual({ password_minimum_length: 8, page_name: 'my_home' });
  });

  test('does not mutate the inherited values', () => {
    const layout = { page_name: 'my_home' };
    preparePortalLayoutValues(layout, 8);
    expect(layout).toEqual({ page_name: 'my_home' });
  });

  test('composes with the config read', () => {
    expect(preparePortalLayoutValues({}, readPasswordMinimumLength('12'))).toEqual({
      password_minimum_length: 12,
    });
  });
});
