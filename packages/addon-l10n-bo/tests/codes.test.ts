import { describe, expect, test } from 'bun:test';

import {
  BO_ACCOUNTS,
  BO_CODE_DIGITS,
  BoTemplateError,
  boAccountCodeFamily,
  boMatchesAccountCodeFamily,
  padBoAccountCode,
} from '@odoo/addon-l10n-bo';

describe('BO account codes (code_digits 6)', () => {
  test('pads with trailing zeros to code_digits', () => {
    expect(BO_CODE_DIGITS).toBe('6');
    expect(padBoAccountCode('1112')).toBe('111200');
    expect(padBoAccountCode('11211')).toBe('112110');
    expect(padBoAccountCode('53008')).toBe('530080');
    expect(padBoAccountCode('21399')).toBe('213990');
    expect(padBoAccountCode('331')).toBe('331000');
  });

  test('never truncates a code at or beyond the width', () => {
    expect(padBoAccountCode('123456')).toBe('123456');
    expect(padBoAccountCode('1234567')).toBe('1234567');
    expect(padBoAccountCode('1112', 4)).toBe('1112');
    expect(padBoAccountCode('1112', '5')).toBe('11120');
  });

  test('an invalid code_digits is a typed error', () => {
    for (const bad of ['-1', '1.5', 'abc']) {
      try {
        padBoAccountCode('1112', bad);
        throw new Error('expected a throw');
      } catch (error) {
        expect(error).toBeInstanceOf(BoTemplateError);
        expect((error as BoTemplateError).code).toBe('invalid_code_digits');
      }
    }
  });

  test('every BO account code pads to six characters', () => {
    for (const account of BO_ACCOUNTS) {
      expect(padBoAccountCode(account.code)).toHaveLength(6);
      expect(padBoAccountCode(account.code)).toMatch(new RegExp(`^${account.code}0*$`));
    }
  });

  test('the adoption family is the template code followed by zeros', () => {
    const family = boAccountCodeFamily('1112');
    expect(family.source).toBe('^11120*$');
    for (const match of ['1112', '11120', '111200']) {
      expect(boMatchesAccountCodeFamily('1112', match)).toBe(true);
    }
    for (const miss of ['111201', '11121', '1120', '']) {
      expect(boMatchesAccountCodeFamily('1112', miss)).toBe(false);
    }
  });

  test('a dotted code is matched literally, not as a SIMILAR TO pattern', () => {
    expect(boMatchesAccountCodeFamily('1.1.01', '1.1.0100')).toBe(true);
    expect(boMatchesAccountCodeFamily('1.1.01', '1x1x0100')).toBe(false);
  });
});
