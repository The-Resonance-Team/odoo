import { describe, expect, test } from 'bun:test';

import { retrieveAuAccountType } from '@odoo/addon-l10n-au';

describe('AU ABA account-number detection (res_partner_bank.py:12-17)', () => {
  test('short numeric, spaced and hyphenated numbers are ABA', () => {
    expect(retrieveAuAccountType('12345678')).toBe('aba');
    expect(retrieveAuAccountType('123456789')).toBe('aba');
    expect(retrieveAuAccountType('123-45678')).toBe('aba');
    expect(retrieveAuAccountType('1')).toBe('aba');
  });

  test('empty, all-zero and non-numeric numbers stay bank', () => {
    expect(retrieveAuAccountType('')).toBe('bank');
    expect(retrieveAuAccountType(null)).toBe('bank');
    expect(retrieveAuAccountType(undefined)).toBe('bank');
    expect(retrieveAuAccountType('000000000')).toBe('bank');
    expect(retrieveAuAccountType('000-000')).toBe('bank');
    expect(retrieveAuAccountType('abcdefghi')).toBe('bank');
    expect(retrieveAuAccountType('12345678A')).toBe('bank');
  });

  test('more than nine characters stay bank', () => {
    expect(retrieveAuAccountType('1234567890')).toBe('bank');
    expect(retrieveAuAccountType('12 345 678 9')).toBe('bank');
  });

  test('a non-bank super type is never overridden', () => {
    expect(retrieveAuAccountType('12345678', 'iban')).toBe('iban');
    expect(retrieveAuAccountType('12345678', 'aba')).toBe('aba');
  });
});
