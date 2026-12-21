import { describe, expect, test } from 'bun:test';

import {
  QaTemplateError,
  qaAccountAncestors,
  qaAccountCode,
  qaAccountPath,
  qaAccountRow,
  type QaAccountBundleRow,
} from '@odoo/addon-l10n-qa';

const row = (over: Partial<QaAccountBundleRow>): QaAccountBundleRow => ({
  xmlid: 'x',
  parentXmlid: null,
  active: true,
  name: { en_US: 'x' },
  code: '100102',
  accountType: 'asset_current',
  reconcile: null,
  ...over,
});

const thrown = (run: () => unknown): QaTemplateError => {
  try {
    run();
  } catch (error) {
    return error as QaTemplateError;
  }
  throw new Error('expected the call to throw');
};

describe('qaAccountCode (chart_template.py:462, :548-553)', () => {
  test('an active 6-digit code is unchanged', () => {
    expect(qaAccountCode(row({ code: '100102', active: true }))).toBe('100102');
  });

  test('an active short code is right-padded with zeroes to code_digits', () => {
    expect(qaAccountCode(row({ code: '1001', active: true }))).toBe('100100');
    expect(qaAccountCode(row({ code: '4001', active: true }))).toBe('400100');
  });

  test('a null active (model default true) is padded', () => {
    expect(qaAccountCode(row({ code: '1001', active: null }))).toBe('100100');
  });

  test('an inactive group code is never padded', () => {
    expect(qaAccountCode(row({ code: '500600-500649', active: false }))).toBe('500600-500649');
    expect(qaAccountCode(row({ code: '1001', active: false }))).toBe('1001');
  });

  test('a longer code is not truncated and another width is honored', () => {
    expect(qaAccountCode(row({ code: '1234567', active: true }))).toBe('1234567');
    expect(qaAccountCode(row({ code: '100102', active: true }), 8)).toBe('10010200');
  });
});

describe('qaAccountRow', () => {
  test('returns the bundle row', () => {
    expect(qaAccountRow('qa_account_100201').code).toBe('100201');
  });

  test('an unknown xmlid fails closed', () => {
    const error = thrown(() => qaAccountRow('qa_account_missing'));
    expect(error).toBeInstanceOf(QaTemplateError);
    expect(error.code).toBe('unknown_account_xmlid');
    expect(error.message).toContain('qa_account_missing');
  });
});

describe('qaAccountAncestors and qaAccountPath (account_account.py:134-142, :406-409)', () => {
  test('a leaf has one group ancestor and a group none', () => {
    expect(qaAccountAncestors('qa_account_100201').map((r) => r.xmlid)).toEqual(['qa_group_04']);
    expect(qaAccountAncestors('qa_group_04')).toEqual([]);
  });

  test('the path is root-first and includes the account', () => {
    expect(qaAccountPath('qa_account_100201').map((r) => r.xmlid)).toEqual([
      'qa_group_04',
      'qa_account_100201',
    ]);
    expect(qaAccountPath('qa_group_04').map((r) => r.xmlid)).toEqual(['qa_group_04']);
  });

  test('a dangling parent fails closed', () => {
    const rows = [row({ xmlid: 'a', parentXmlid: 'missing' })];
    const error = thrown(() => qaAccountAncestors('a', rows));
    expect(error.code).toBe('dangling_account_parent');
    expect(error.message).toContain('a -> missing');
  });

  test('a parent cycle fails closed', () => {
    const rows = [row({ xmlid: 'a', parentXmlid: 'b' }), row({ xmlid: 'b', parentXmlid: 'a' })];
    const error = thrown(() => qaAccountAncestors('a', rows));
    expect(error.code).toBe('account_parent_cycle');
  });

  test('a multi-level chain is walked nearest-first', () => {
    const rows = [
      row({ xmlid: 'root', parentXmlid: null }),
      row({ xmlid: 'mid', parentXmlid: 'root' }),
      row({ xmlid: 'leaf', parentXmlid: 'mid' }),
    ];
    expect(qaAccountAncestors('leaf', rows).map((r) => r.xmlid)).toEqual(['mid', 'root']);
    expect(qaAccountPath('leaf', rows).map((r) => r.xmlid)).toEqual(['root', 'mid', 'leaf']);
  });
});
