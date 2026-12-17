import { describe, expect, test } from 'bun:test';

import {
  addDays,
  baseLineTaxIds,
  checkChildrenTaxesNotShared,
  computeDateFrom,
  computeDisplayLockDateWarning,
  effectiveMoveType,
  selectBaseLineDocumentType,
} from '../index';

import type { MoveType } from '@odoo/addon-account';

// Odoo source cases: odoo-old/addons/account_update_tax_tags/tests/test_account_update_tax_tags_wizard.py
// (test_update_date_from, test_update_all_move_type, test_update_move_type_entry,
// test_update_child_tax, test_child_tax_multiple_parent_raises, test_update_with_caba_taxes).

describe('addDays', () => {
  test('crosses month, year and leap-day boundaries', () => {
    expect(addDays('2023-12-31', 1)).toBe('2024-01-01');
    expect(addDays('2023-01-31', 1)).toBe('2023-02-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2023-02-28', 1)).toBe('2023-03-01');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });
});

describe('computeDateFrom', () => {
  // test_update_date_from: the wizard starts the day after tax_lock_date, or today without one.
  test('the day after the tax lock date', () => {
    expect(computeDateFrom({ taxLockDate: '2023-12-31', today: '2023-12-31' })).toBe('2024-01-01');
  });

  test('today without a tax lock date', () => {
    expect(computeDateFrom({ taxLockDate: null, today: '2023-02-23' })).toBe('2023-02-23');
  });
});

describe('computeDisplayLockDateWarning', () => {
  test('warns only for a date_from before the lock date', () => {
    expect(computeDisplayLockDateWarning('2024-01-01', '2023-12-31')).toBe(true);
    expect(computeDisplayLockDateWarning('2024-01-01', '2024-01-01')).toBe(false);
    expect(computeDisplayLockDateWarning('2024-01-01', '2024-01-02')).toBe(false);
    expect(computeDisplayLockDateWarning(null, '2023-12-31')).toBe(false);
  });
});

describe('checkChildrenTaxesNotShared', () => {
  // test_child_tax_multiple_parent_raises
  test('a child under two parents is refused', () => {
    expect(() =>
      checkChildrenTaxesNotShared([{ childrenIds: [1, 2] }, { childrenIds: [2, 3] }]),
    ).toThrow('Update with children taxes that are child of multiple parents is not supported.');
  });

  test('disjoint children are accepted', () => {
    expect(() =>
      checkChildrenTaxesNotShared([{ childrenIds: [1, 2] }, { childrenIds: [3] }]),
    ).not.toThrow();
  });

  test('no group tax is accepted', () => {
    expect(() =>
      checkChildrenTaxesNotShared([{ childrenIds: [] }, { childrenIds: [] }]),
    ).not.toThrow();
  });
});

describe('effectiveMoveType', () => {
  // test_update_with_caba_taxes: the cash-basis move takes the origin invoice's type.
  test('the cash-basis origin move wins when set', () => {
    expect(effectiveMoveType('entry', 'out_invoice')).toBe('out_invoice');
    expect(effectiveMoveType('entry', null)).toBe('entry');
    expect(effectiveMoveType('out_invoice', undefined)).toBe('out_invoice');
  });
});

describe('selectBaseLineDocumentType', () => {
  const documentType = (
    moveType: MoveType,
    taxTypeUse: 'sale' | 'purchase' | 'none',
    balance = 0,
  ) => selectBaseLineDocumentType({ moveType, taxTypeUse, balance });

  // test_update_all_move_type: invoices and receipts use invoice lines, refunds use refund lines.
  test('invoice and refund move types', () => {
    expect(documentType('out_invoice', 'sale')).toBe('invoice');
    expect(documentType('in_invoice', 'purchase')).toBe('invoice');
    expect(documentType('out_receipt', 'sale')).toBe('invoice');
    expect(documentType('in_receipt', 'purchase')).toBe('invoice');
    expect(documentType('out_refund', 'sale')).toBe('refund');
    expect(documentType('in_refund', 'purchase')).toBe('refund');
  });

  // test_update_move_type_entry: the balance sign decides, per tax type.
  test('entry lines: sale tax', () => {
    expect(documentType('entry', 'sale', -1000)).toBe('invoice');
    expect(documentType('entry', 'sale', 1000)).toBe('refund');
  });

  test('entry lines: purchase tax', () => {
    expect(documentType('entry', 'purchase', -1000)).toBe('refund');
    expect(documentType('entry', 'purchase', 1000)).toBe('invoice');
  });

  test('entry lines: a zero balance defaults to invoice', () => {
    expect(documentType('entry', 'sale', 0)).toBe('invoice');
    expect(documentType('entry', 'purchase', 0)).toBe('invoice');
  });

  test('a tax without type matches no repartition line', () => {
    expect(documentType('entry', 'none', -1000)).toBeNull();
  });
});

describe('baseLineTaxIds', () => {
  // test_update_child_tax: a group tax joins its children, else the tax itself.
  test('the children replace the parent, else the parent', () => {
    expect(baseLineTaxIds(10, [])).toEqual([10]);
    expect(baseLineTaxIds(10, [11, 12])).toEqual([11, 12]);
  });
});
