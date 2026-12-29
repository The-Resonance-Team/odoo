import { describe, expect, test } from 'bun:test';

import {
  ACCOUNTING_ASSERT_TEST_DATA,
  CODE_EXEC_DEFAULT,
  SUCCESS_MESSAGE,
  formatTestResultItem,
  normalizeAccountingAssertTest,
  normalizeTestResults,
  orderColumns,
} from '@odoo/addon-account-test';

// Source: odoo-old/addons/account_test/models/accounting_assert_test.py and
// report/report_account_test.py (Odoo 20 @ 67611077d3ee). No Odoo unit tests
// exist for this addon; values are transcribed from the source.

describe('CODE_EXEC_DEFAULT (:9-15)', () => {
  test('matches the model default python template', () => {
    expect(CODE_EXEC_DEFAULT).toBe(`\
res = []
cr.execute("select id, code from account_journal")
for record in cr.dictfetchall():
    res.append(record['code'])
result = res
`);
  });
});

describe('normalizeAccountingAssertTest (:24-28 defaults)', () => {
  test('applies Odoo field defaults', () => {
    expect(normalizeAccountingAssertTest({ name: 'T' })).toEqual({
      name: 'T',
      desc: null,
      codeExec: CODE_EXEC_DEFAULT,
      active: true,
      sequence: 10,
    });
  });

  test('preserves provided values', () => {
    expect(
      normalizeAccountingAssertTest({
        name: 'N',
        desc: 'D',
        codeExec: 'result = []',
        active: false,
        sequence: 3,
      }),
    ).toEqual({
      name: 'N',
      desc: 'D',
      codeExec: 'result = []',
      active: false,
      sequence: 3,
    });
  });
});

describe('ACCOUNTING_ASSERT_TEST_DATA (active data records)', () => {
  test('exports the six uncommented Odoo records in source order', () => {
    expect(ACCOUNTING_ASSERT_TEST_DATA.map((r) => [r.key, r.sequence])).toEqual([
      ['account_test_01', 1],
      ['account_test_03', 3],
      ['account_test_05', 5],
      ['account_test_05_2', 6],
      ['account_test_06', 7],
      ['account_test_07', 8],
    ]);
  });

  test('records keep the Odoo python code bodies as data', () => {
    const byKey = new Map(ACCOUNTING_ASSERT_TEST_DATA.map((r) => [r.key, r]));
    expect(byKey.get('account_test_01')?.codeExec).toContain('sum(debit)-sum(credit) as balance');
    expect(byKey.get('account_test_03')?.codeExec).toContain(
      "order_columns=['am_date','ml_date','am.date','ml.date','am.id']",
    );
    expect(byKey.get('account_test_06')?.codeExec).toContain('from odoo import _');
    expect(byKey.get('account_test_07')?.codeExec).toContain(
      "column_order = ['name','difference']",
    );
  });
});

describe('order_columns (:27-37)', () => {
  test('returns selected columns in the requested order, skipping missing ones', () => {
    expect(orderColumns({ b: 2, a: 1, c: 3 }, ['a', 'missing', 'c'])).toEqual([
      ['a', 1],
      ['c', 3],
    ]);
  });

  test('falls back to object key order when no columns are given', () => {
    expect(orderColumns({ b: 2, a: 1 })).toEqual([
      ['b', 2],
      ['a', 1],
    ]);
  });

  test('empty column list falls back to object key order', () => {
    expect(orderColumns({ x: 9 }, [])).toEqual([['x', 9]]);
  });
});

describe('format/normalize result (_execute_code :51-70)', () => {
  test('dict items are formatted as key: value in column order', () => {
    expect(formatTestResultItem({ name: 'A', difference: 5 }, ['name', 'difference'])).toBe(
      'name: A, difference: 5',
    );
  });

  test('non-dict items are stringified', () => {
    expect(formatTestResultItem('oops', null)).toBe('oops');
    expect(formatTestResultItem(42, null)).toBe('42');
  });

  test('empty result reports success', () => {
    expect(normalizeTestResults([])).toEqual([SUCCESS_MESSAGE]);
    expect(normalizeTestResults(new Set())).toEqual([SUCCESS_MESSAGE]);
  });

  test('a scalar result is wrapped, not treated as empty', () => {
    expect(normalizeTestResults(null)).toEqual(['null']);
    expect(normalizeTestResults(0)).toEqual(['0']);
    expect(normalizeTestResults('plain')).toEqual(['plain']);
  });

  test('dict result is wrapped as a single formatted item', () => {
    expect(normalizeTestResults({ a: 1, b: 2 }, ['b', 'a'])).toEqual(['b: 2, a: 1']);
  });

  test('list results are formatted item by item', () => {
    expect(
      normalizeTestResults(
        ['* The test failed for these movement lines:', { move_id: 7, balance: -1 }],
        ['move_id', 'balance'],
      ),
    ).toEqual(['* The test failed for these movement lines:', 'move_id: 7, balance: -1']);
  });

  test('a custom success message can be supplied', () => {
    expect(normalizeTestResults([], null, 'OK')).toEqual(['OK']);
  });
});
