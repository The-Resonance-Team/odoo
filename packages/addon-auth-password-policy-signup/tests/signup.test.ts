import { describe, expect, test } from 'bun:test';

import {
  AUTH_PASSWORD_POLICY_MODULE,
  configInt,
  frontendTranslationModules,
  signupConfigWithPasswordPolicy,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_password_policy_signup.
//   controllers.py AddPolicyData.get_auth_signup_config :7-10
//   models/ir_http.py IrHttp._get_translation_frontend_modules_name :9-11
//   ir.config_parameter.get_int / _get / _convert (base)
// The addon ships no tests/ directory, so these expectations are read from the
// source rather than ported from Odoo test cases.

describe('configInt', () => {
  test('a decimal string is an int', () => {
    expect(configInt('42')).toBe(42);
  });

  test('surrounding whitespace and a sign are accepted like Python int()', () => {
    expect(configInt(' 42 ')).toBe(42);
    expect(configInt('+7')).toBe(7);
    expect(configInt('-3')).toBe(-3);
  });

  test('-0 is normalized to 0', () => {
    const value = configInt('-0');
    expect(value).toBe(0);
    expect(Object.is(value, -0)).toBe(false);
  });

  test('an empty, float-like or junk value falls back to the default', () => {
    // _get catches the ValueError of int() and returns INVALID_VALUE
    expect(configInt('')).toBe(0);
    expect(configInt('12.5')).toBe(0);
    expect(configInt('abc')).toBe(0);
  });

  test('a missing or undefined parameter is the default', () => {
    expect(configInt(null)).toBe(0);
    expect(configInt(undefined)).toBe(0);
  });

  test('the default is returned only for missing or invalid values', () => {
    expect(configInt(null, 5)).toBe(5);
    expect(configInt('abc', 5)).toBe(5);
    expect(configInt('3', 5)).toBe(3);
  });

  test('underscored digits are a documented difference from Python int()', () => {
    // Python int('1_000') is 1000; the port keeps ASCII plain digits only.
    expect(configInt('1_000')).toBe(0);
  });
});

describe('signupConfigWithPasswordPolicy', () => {
  test('the parsed minimum length overrides the inherited config', () => {
    // d['password_minimum_length'] = get_int('auth_password_policy.minlength')
    expect(
      signupConfigWithPasswordPolicy({ signup_enabled: true, password_minimum_length: 8 }, '12'),
    ).toEqual({ signup_enabled: true, password_minimum_length: 12 });
  });

  test('a missing parameter is 0', () => {
    expect(signupConfigWithPasswordPolicy({ signup_enabled: true }, null)).toEqual({
      signup_enabled: true,
      password_minimum_length: 0,
    });
  });

  test('an invalid parameter is 0', () => {
    expect(signupConfigWithPasswordPolicy({}, 'not-a-number')).toEqual({
      password_minimum_length: 0,
    });
  });

  test('the base config is not mutated', () => {
    const base = { signup_enabled: true };
    signupConfigWithPasswordPolicy(base, '12');
    expect(base).toEqual({ signup_enabled: true });
  });
});

describe('frontendTranslationModules', () => {
  test('auth_password_policy is appended to the inherited modules', () => {
    // mods = super() -> ['web']; return mods + ['auth_password_policy']
    expect(frontendTranslationModules(['web'])).toEqual(['web', AUTH_PASSWORD_POLICY_MODULE]);
  });

  test('the inherited order is preserved', () => {
    expect(frontendTranslationModules(['web', 'portal'])).toEqual([
      'web',
      'portal',
      'auth_password_policy',
    ]);
  });

  test('the module is appended even when already listed, as Odoo does', () => {
    expect(frontendTranslationModules(['auth_password_policy'])).toEqual([
      'auth_password_policy',
      'auth_password_policy',
    ]);
  });

  test('the base list is not mutated', () => {
    const base = ['web'];
    frontendTranslationModules(base);
    expect(base).toEqual(['web']);
  });
});
