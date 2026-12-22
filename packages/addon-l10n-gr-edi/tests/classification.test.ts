import { describe, expect, test } from 'bun:test';

import {
  availableClassificationCategory,
  availableClassificationType,
  availableClassificationVat,
  isAssociateInvoiceType,
} from '@odoo/addon-l10n-gr-edi';

// Ported from odoo-old/addons/l10n_gr_edi/tests/test_mydata_invoice.py
// (test_mydata_available_inv_type_values, Odoo 20) and the
// CLASSIFICATION_MAP data of preferred_classification.py.

describe('availableClassificationCategory (preferred_classification.py:919-937)', () => {
  test('invoice type 1.1 exposes every category in map order', () => {
    expect(availableClassificationCategory('1.1')).toBe(
      'category1_1,category1_2,category1_3,category1_4,category1_5,' +
        'category1_7,category1_8,category1_9,category1_95,' +
        'category2_1,category2_2,category2_3,category2_4,category2_5,' +
        'category2_7,category2_10,category2_11,category2_95',
    );
  });

  test('category type filters income or expense categories', () => {
    expect(availableClassificationCategory('1.1', '1')).toBe(
      'category1_1,category1_2,category1_3,category1_4,category1_5,' +
        'category1_7,category1_8,category1_9,category1_95',
    );
    expect(availableClassificationCategory('1.1', '2')).toBe(
      'category2_1,category2_2,category2_3,category2_4,category2_5,' +
        'category2_7,category2_10,category2_11,category2_95',
    );
  });

  test('associate types and unknown types expose nothing', () => {
    expect(availableClassificationCategory('1.6')).toBe('');
    expect(availableClassificationCategory('')).toBe('');
    expect(availableClassificationCategory('99.9')).toBe('');
  });
});

describe('availableClassificationType (preferred_classification.py:939-965)', () => {
  test('a tuple category joins its types (Odoo test)', () => {
    expect(availableClassificationType('1.1', 'category1_1')).toBe(
      'E3_561_001,E3_561_002,E3_561_007',
    );
  });

  test('all_above unions the same-group tuple types (Odoo test sorts)', () => {
    expect(availableClassificationType('1.1', 'category1_8').split(',').sort()).toEqual([
      'E3_561_001',
      'E3_561_002',
      'E3_561_007',
      'E3_562',
      'E3_563',
      'E3_564',
      'E3_565',
      'E3_566',
      'E3_567',
      'E3_568',
      'E3_570',
      'E3_596',
      'E3_597',
      'E3_880_001',
      'E3_881_001',
      'E3_881_003',
      'E3_881_004',
    ]);
  });

  test('a blank category exposes nothing', () => {
    expect(availableClassificationType('1.1', 'category2_95')).toBe('');
  });

  test('unknown combinations expose nothing', () => {
    expect(availableClassificationType('1.6', 'category1_1')).toBe('');
    expect(availableClassificationType('1.1', 'category9_1')).toBe('');
    expect(availableClassificationType('1.1', '')).toBe('');
  });
});

describe('availableClassificationVat (preferred_classification.py:967-981)', () => {
  test('expense categories expose every VAT classification', () => {
    expect(availableClassificationVat('1.1', 'category2_1')).toBe(
      'VAT_361,VAT_362,VAT_363,VAT_364,VAT_365,VAT_366',
    );
  });

  test('income categories expose nothing', () => {
    expect(availableClassificationVat('1.1', 'category1_1')).toBe('');
  });

  test('unknown combinations expose nothing', () => {
    expect(availableClassificationVat('3.1', 'category1_3')).toBe('');
    expect(availableClassificationVat('1.6', 'category2_1')).toBe('');
  });
});

describe('isAssociateInvoiceType', () => {
  test('only the associate entries are linked types', () => {
    expect(isAssociateInvoiceType('1.6')).toBe(true);
    expect(isAssociateInvoiceType('2.4')).toBe(true);
    expect(isAssociateInvoiceType('5.1')).toBe(true);
    expect(isAssociateInvoiceType('1.1')).toBe(false);
    expect(isAssociateInvoiceType(null)).toBe(false);
  });
});
