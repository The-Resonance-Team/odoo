import { describe, expect, test } from 'bun:test';

import {
  IQ_ACCOUNTS,
  IQ_CODE_DIGITS,
  IqLocalizationError,
  iqAccountClosure,
  iqAccountCode,
  iqTaxAccountClosure,
  normalizeIqAccountCode,
} from '@odoo/addon-l10n-iq';

describe('normalizeIqAccountCode (account chart_template code_digits)', () => {
  test('code_digits is 6', () => {
    expect(IQ_CODE_DIGITS).toBe('6');
  });

  test('pads an active short code with zeros on the right', () => {
    // f'{code:<06}' (chart_template.py:548-553): '1001' -> '100100'.
    expect(normalizeIqAccountCode('1001')).toBe('100100');
    expect(normalizeIqAccountCode('2009')).toBe('200900');
    expect(normalizeIqAccountCode('5009')).toBe('500900');
  });

  test('leaves a code at or over code_digits unchanged', () => {
    expect(normalizeIqAccountCode('100102')).toBe('100102');
    expect(normalizeIqAccountCode('500600-500649')).toBe('500600-500649');
  });

  test('leaves an inactive code unchanged', () => {
    // values.get("active", True) is False for the group rows.
    expect(normalizeIqAccountCode('1001', false)).toBe('1001');
    expect(normalizeIqAccountCode('1001', true)).toBe('100100');
  });

  test('applies the row active flag from the bundle', () => {
    const byXmlid = new Map(IQ_ACCOUNTS.map((row) => [row.xmlid, row]));
    expect(iqAccountCode(byXmlid.get('iq_group_02')!)).toBe('1001');
    expect(iqAccountCode(byXmlid.get('iq_account_100102')!)).toBe('100102');
  });
});

describe('IQ account closure', () => {
  test('tax accounts close over their parent groups, parent first', () => {
    expect(iqTaxAccountClosure().map((row) => row.xmlid)).toEqual([
      'iq_group_16',
      'iq_account_200902',
      'iq_group_17',
      'iq_account_201001',
    ]);
  });

  test('a repeated request appears once', () => {
    const rows = iqAccountClosure(['iq_account_100202', 'iq_account_100202']);
    expect(rows.map((row) => row.xmlid)).toEqual(['iq_group_03', 'iq_account_100202']);
  });

  test('an unknown requested xmlid raises', () => {
    try {
      iqAccountClosure(['iq_account_missing']);
      throw new Error('expected the closure to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(IqLocalizationError);
      expect((error as IqLocalizationError).code).toBe('unknown_account');
    }
  });
});
