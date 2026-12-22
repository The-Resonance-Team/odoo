import { describe, expect, test } from 'bun:test';

import { accountCodeMatches, padAccountCode } from '@odoo/addon-l10n-syscohada';

describe('padAccountCode (chart_template.py:462, :549-553)', () => {
  test('pads active codes to code_digits with trailing zeros', () => {
    expect(padAccountCode('4111', 6)).toBe('411100');
    expect(padAccountCode('41', 6)).toBe('410000');
    expect(padAccountCode('99', 6)).toBe('990000');
    expect(padAccountCode('411100', 6)).toBe('411100');
  });

  test('inactive accounts keep their raw code', () => {
    expect(padAccountCode('4111', 6, false)).toBe('4111');
  });

  test('a code longer than code_digits is unchanged', () => {
    expect(padAccountCode('1234567', 6)).toBe('1234567');
  });

  test('code_digits 3 pads to 3', () => {
    expect(padAccountCode('41', 3)).toBe('410');
  });
});

describe('accountCodeMatches (chart_template.py:469-470, code SIMILAR TO prefix 0*)', () => {
  test('matches the prefix followed only by zeros', () => {
    expect(accountCodeMatches('411100', '4111')).toBe(true);
    expect(accountCodeMatches('411000', '411')).toBe(true);
    expect(accountCodeMatches('41', '41')).toBe(true);
  });

  test('rejects a non-zero remainder or a different prefix', () => {
    expect(accountCodeMatches('411101', '4111')).toBe(false);
    expect(accountCodeMatches('411100', '4112')).toBe(false);
    expect(accountCodeMatches('411', '4111')).toBe(false);
  });
});
