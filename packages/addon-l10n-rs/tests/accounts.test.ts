import { describe, expect, test } from 'bun:test';

import {
  RS_ACCOUNTS,
  normalizeRsAccountCode,
  rsAccountByXmlid,
  rsAccountClosure,
  rsTaxAccountClosure,
  type RsAccountBundleRow,
} from '@odoo/addon-l10n-rs';

describe('RS account code normalization (chart_template.py:548-553)', () => {
  test('pads active codes on the right to code_digits 4', () => {
    expect(normalizeRsAccountCode('204')).toBe('2040');
    expect(normalizeRsAccountCode('000')).toBe('0000');
    expect(normalizeRsAccountCode('0430')).toBe('0430');
    expect(normalizeRsAccountCode('5791')).toBe('5791');
  });

  test('honours another width and leaves inactive codes untouched', () => {
    expect(normalizeRsAccountCode('204', { codeDigits: 3 })).toBe('204');
    expect(normalizeRsAccountCode('204', { codeDigits: 6 })).toBe('204000');
    expect(normalizeRsAccountCode('204', { active: false })).toBe('204');
    expect(normalizeRsAccountCode('')).toBe('0000');
  });

  test('every RS account code stays unique after padding', () => {
    const padded = RS_ACCOUNTS.map((row) => normalizeRsAccountCode(row.code));
    expect(new Set(padded).size).toBe(RS_ACCOUNTS.length);
  });
});

describe('RS account closures', () => {
  test('looks up accounts by xmlid', () => {
    expect(rsAccountByXmlid('rs_204')?.code).toBe('204');
    expect(rsAccountByXmlid('rs_missing')).toBeNull();
  });

  test('the tax closure is the 7 accounts the repartition lines reference, in order', () => {
    expect(rsTaxAccountClosure().map((row) => row.xmlid)).toEqual([
      'rs_470',
      'rs_471',
      'rs_270',
      'rs_271',
      'rs_274',
      'rs_275',
      'rs_278',
    ]);
  });

  test('walks parents first and deduplicates roots', () => {
    const accounts: readonly RsAccountBundleRow[] = [
      { ...(RS_ACCOUNTS[0] as RsAccountBundleRow), xmlid: 'child', parentXmlid: 'parent' },
      { ...(RS_ACCOUNTS[0] as RsAccountBundleRow), xmlid: 'parent', parentXmlid: null },
    ];
    expect(rsAccountClosure(['child', 'parent', 'child'], accounts).map((r) => r.xmlid)).toEqual([
      'parent',
      'child',
    ]);
  });

  test('skips unknown xmlids and a missing parent', () => {
    const accounts: readonly RsAccountBundleRow[] = [
      { ...(RS_ACCOUNTS[0] as RsAccountBundleRow), xmlid: 'orphan', parentXmlid: 'gone' },
    ];
    expect(rsAccountClosure(['missing', 'orphan'], accounts).map((r) => r.xmlid)).toEqual([
      'orphan',
    ]);
  });
});
