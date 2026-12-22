import { describe, expect, test } from 'bun:test';

import {
  cpvCodeForLine,
  DEFAULT_PREFERRED_CLASSIFICATION,
  lineAvailableClassificationCategory,
  needTaxExemptionCategory,
  selectPreferredClassification,
  taxExemptionCategory,
} from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/models/account_move_line.py (Odoo 20).

describe('lineAvailableClassificationCategory (account_move_line.py:87-110)', () => {
  test('a sale line without detail type offers income categories', () => {
    expect(
      lineAvailableClassificationCategory({ invType: '1.1', moveType: 'out_invoice' }).startsWith(
        'category1_1,category1_2',
      ),
    ).toBe(true);
  });

  test('detail type 1 switches a sale line to expense categories', () => {
    expect(
      lineAvailableClassificationCategory({
        invType: '1.1',
        moveType: 'out_invoice',
        detailType: '1',
      }).startsWith('category2_1,category2_2'),
    ).toBe(true);
  });

  test('expense-sending types are expense even on a sale', () => {
    expect(
      lineAvailableClassificationCategory({ invType: '3.1', moveType: 'out_invoice' }).startsWith(
        'category2_1,category2_2',
      ),
    ).toBe(true);
  });

  test('purchase lines are expense', () => {
    expect(
      lineAvailableClassificationCategory({ invType: '13.1', moveType: 'in_invoice' }).startsWith(
        'category2_1,category2_2',
      ),
    ).toBe(true);
  });

  test('associate types need a correlated invoice', () => {
    expect(lineAvailableClassificationCategory({ invType: '1.6', moveType: 'out_invoice' })).toBe(
      '',
    );
    expect(
      lineAvailableClassificationCategory({
        invType: '1.6',
        moveType: 'out_invoice',
        hasCorrelation: true,
        correlationInvType: '1.1',
      }).startsWith('category1_1,category1_2'),
    ).toBe(true);
  });

  test('no invoice type yields nothing', () => {
    expect(lineAvailableClassificationCategory({ invType: null, moveType: 'out_invoice' })).toBe(
      '',
    );
  });
});

describe('needTaxExemptionCategory (account_move_line.py:207-210)', () => {
  test('exactly one zero-amount tax', () => {
    expect(needTaxExemptionCategory([0])).toBe(true);
    expect(needTaxExemptionCategory([24])).toBe(false);
    expect(needTaxExemptionCategory([0, 0])).toBe(false);
    expect(needTaxExemptionCategory([])).toBe(false);
  });
});

describe('taxExemptionCategory (account_move_line.py:213-220)', () => {
  test('Greek zero-tax lines default to the tax category then 1', () => {
    expect(taxExemptionCategory({ countryCode: 'GR', taxAmounts: [0], taxDefault: '3' })).toBe('3');
    expect(taxExemptionCategory({ countryCode: 'GR', taxAmounts: [0] })).toBe('1');
    expect(
      taxExemptionCategory({ countryCode: 'GR', taxAmounts: [0], current: '5', taxDefault: '3' }),
    ).toBe('5');
  });

  test('other lines are cleared', () => {
    expect(taxExemptionCategory({ countryCode: 'GR', taxAmounts: [24] })).toBeNull();
    expect(taxExemptionCategory({ countryCode: 'FR', taxAmounts: [0] })).toBeNull();
  });
});

describe('cpvCodeForLine (account_move_line.py:71-76)', () => {
  test('copies the product code or clears it', () => {
    expect(cpvCodeForLine('123123')).toBe('123123');
    expect(cpvCodeForLine(null)).toBeNull();
    expect(cpvCodeForLine('')).toBeNull();
  });
});

describe('selectPreferredClassification (account_move_line.py:128-173)', () => {
  const matching = { invType: '1.1', clsCategory: 'category1_1', clsType: 'E3_561_001' };

  test('the first candidate matching the domain wins', () => {
    expect(
      selectPreferredClassification({
        candidates: [matching],
        invType: '1.1',
        availableClsCategory: 'category1_1,category1_2',
      }),
    ).toEqual(matching);
  });

  test('withCategory also matches the line category and available types', () => {
    expect(
      selectPreferredClassification({
        candidates: [matching],
        invType: '1.1',
        availableClsCategory: 'category1_1',
        availableClsType: 'E3_561_001,E3_561_002',
        clsCategory: 'category1_1',
        withCategory: true,
      }),
    ).toEqual(matching);
    expect(
      selectPreferredClassification({
        candidates: [matching],
        invType: '1.1',
        availableClsCategory: 'category1_1',
        availableClsType: 'E3_561_002',
        clsCategory: 'category1_1',
        withCategory: true,
      }),
    ).toBeNull();
  });

  test('the default row is used when the domain still matches', () => {
    expect(
      selectPreferredClassification({
        candidates: [],
        invType: '1.1',
        availableClsCategory: 'category1_2',
      }),
    ).toEqual(DEFAULT_PREFERRED_CLASSIFICATION);
  });

  test('the default row is filtered out when it does not match', () => {
    expect(
      selectPreferredClassification({
        candidates: [],
        invType: '2.1',
        availableClsCategory: 'category1_2',
      }),
    ).toBeNull();
  });
});
