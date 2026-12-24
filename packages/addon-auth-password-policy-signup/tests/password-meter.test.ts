import { describe, expect, test } from 'bun:test';

import {
  hasMinlength,
  meterVisible,
  parseMinlengthAttribute,
  passwordFromInput,
  passwordMeterSetup,
  passwordMeterState,
  requiredPolicy,
} from '../index';

// Odoo 20 source: odoo-old/addons/auth_password_policy_signup/static/src/public/
// components/password_meter/password_meter.js PasswordMeter.setup :14-27 and
// password_meter.xml Meter t-if :4-7.
// The addon ships no tests/ directory, so these expectations are read from the
// source; the DOM, OWL and auth_password_policy's Meter/ConcretePolicy stay out.

describe('parseMinlengthAttribute', () => {
  test('a numeric attribute is a number', () => {
    expect(parseMinlengthAttribute('12')).toBe(12);
  });

  test('an empty attribute and a missing attribute (null) are 0', () => {
    // Number('') and Number(null) are both 0
    expect(parseMinlengthAttribute('')).toBe(0);
    expect(parseMinlengthAttribute(null)).toBe(0);
  });

  test('undefined and junk are NaN', () => {
    expect(parseMinlengthAttribute(undefined)).toBeNaN();
    expect(parseMinlengthAttribute('abc')).toBeNaN();
    expect(parseMinlengthAttribute('12px')).toBeNaN();
  });
});

describe('hasMinlength', () => {
  test('a number, including 0, is a known minlength', () => {
    expect(hasMinlength(12)).toBe(true);
    expect(hasMinlength(0)).toBe(true);
  });

  test('NaN is not', () => {
    expect(hasMinlength(Number.NaN)).toBe(false);
  });
});

describe('passwordFromInput', () => {
  test('a value is kept and an absent one is empty', () => {
    expect(passwordFromInput('secret')).toBe('secret');
    expect(passwordFromInput('')).toBe('');
    expect(passwordFromInput(null)).toBe('');
    expect(passwordFromInput(undefined)).toBe('');
  });
});

describe('requiredPolicy', () => {
  test('only a minimum length is required, the other requirements are 0', () => {
    // new ConcretePolicy({ minlength }) -> minwords = 0, minclasses = 0
    expect(requiredPolicy(12)).toEqual({ minlength: 12, minwords: 0, minclasses: 0 });
  });

  test('a falsy, NaN or undefined minlength falls back to 0', () => {
    expect(requiredPolicy(0)).toEqual({ minlength: 0, minwords: 0, minclasses: 0 });
    expect(requiredPolicy(Number.NaN)).toEqual({ minlength: 0, minwords: 0, minclasses: 0 });
    expect(requiredPolicy(undefined)).toEqual({ minlength: 0, minwords: 0, minclasses: 0 });
  });
});

describe('meterVisible', () => {
  test('the meter needs a password and a known minlength', () => {
    expect(meterVisible('secret', true)).toBe(true);
    expect(meterVisible('', true)).toBe(false);
    expect(meterVisible('secret', false)).toBe(false);
  });
});

describe('passwordMeterState', () => {
  test('the input value and numeric minlength are read', () => {
    expect(passwordMeterState({ value: 'secret', minlengthAttribute: '12' })).toEqual({
      password: 'secret',
      minlength: 12,
      hasMinlength: true,
    });
  });

  test('an absent attribute (null) parses to 0, which counts as a minlength', () => {
    // Number(null) is 0, so !isNaN is true even without the attribute
    expect(passwordMeterState({ value: 'secret', minlengthAttribute: null })).toEqual({
      password: 'secret',
      minlength: 0,
      hasMinlength: true,
    });
  });

  test('an undefined or junk attribute disables the meter', () => {
    expect(passwordMeterState({ value: 'secret', minlengthAttribute: undefined })).toEqual({
      password: 'secret',
      minlength: Number.NaN,
      hasMinlength: false,
    });
    expect(passwordMeterState({ value: 'secret', minlengthAttribute: 'abc' })).toEqual({
      password: 'secret',
      minlength: Number.NaN,
      hasMinlength: false,
    });
  });

  test('an empty input has an empty password', () => {
    expect(passwordMeterState({ value: '', minlengthAttribute: '8' })).toEqual({
      password: '',
      minlength: 8,
      hasMinlength: true,
    });
  });
});

describe('passwordMeterSetup', () => {
  test('the state carries the required policy built from the minlength', () => {
    expect(passwordMeterSetup({ value: 'secret', minlengthAttribute: '12' })).toEqual({
      password: 'secret',
      minlength: 12,
      hasMinlength: true,
      required: { minlength: 12, minwords: 0, minclasses: 0 },
    });
  });

  test('an unknown minlength still yields a policy, with minlength 0', () => {
    expect(passwordMeterSetup({ value: 'secret', minlengthAttribute: 'abc' })).toEqual({
      password: 'secret',
      minlength: Number.NaN,
      hasMinlength: false,
      required: { minlength: 0, minwords: 0, minclasses: 0 },
    });
  });
});
