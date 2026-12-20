import { describe, expect, test } from 'bun:test';

import {
  HN_ACCOUNTS,
  HN_CODE_DIGITS,
  hnAccountCodeFamily,
  hnMatchesAccountCodeFamily,
  padHnAccountCode,
} from '@odoo/addon-l10n-hn';

describe('padHnAccountCode (chart_template.py:549-553)', () => {
  test('declares the HN code_digits', () => {
    expect(HN_CODE_DIGITS).toBe('9');
  });

  test('is the identity for every HN account code', () => {
    for (const row of HN_ACCOUNTS) expect(padHnAccountCode(row.code)).toBe(row.code);
  });

  test('left-justifies with zeros like Python f-string padding', () => {
    expect(padHnAccountCode('1.1')).toBe('1.1000000');
    expect(padHnAccountCode('1.1', '4')).toBe('1.10');
    expect(padHnAccountCode('1234567890')).toBe('1234567890');
  });

  test('refuses an invalid width', () => {
    expect(() => padHnAccountCode('1', 'x')).toThrow(RangeError);
    expect(() => padHnAccountCode('1', -1)).toThrow(RangeError);
  });
});

describe('hnAccountCodeFamily (chart_template.py:462-466)', () => {
  test('matches the template code followed by zeros', () => {
    expect(hnMatchesAccountCodeFamily('1.1.02.01', '1.1.02.01')).toBe(true);
    expect(hnMatchesAccountCodeFamily('1.1.02.01', '1.1.02.010')).toBe(true);
    expect(hnMatchesAccountCodeFamily('1.1.02.01', '1.1.02.01000')).toBe(true);
    expect(hnMatchesAccountCodeFamily('1.1.02.01', '1.1.02.02')).toBe(false);
    expect(hnMatchesAccountCodeFamily('1.1.02.01', '1.1.02.0')).toBe(false);
  });

  test('treats the code literally, dots included', () => {
    expect(hnAccountCodeFamily('1.1').test('1x1')).toBe(false);
    expect(hnAccountCodeFamily('1.1').test('1.10')).toBe(true);
  });

  test('every HN account code matches its own family', () => {
    for (const row of HN_ACCOUNTS) {
      expect(hnMatchesAccountCodeFamily(row.code, row.code)).toBe(true);
    }
  });
});
