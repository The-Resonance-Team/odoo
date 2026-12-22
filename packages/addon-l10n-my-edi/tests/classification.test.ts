import { describe, expect, test } from 'bun:test';

import {
  CLASSIFICATION_CODES,
  CLASSIFICATION_LIST_ID,
  commodityClassificationCode,
  lineClassificationCode,
} from '@odoo/addon-l10n-my-edi';

// Ported from odoo-old/addons/l10n_my_edi/models/product_template.py:4-78,
// account_move_line.py:28-37 and account_edi_xml_ubl_my.py:535-567
// (Odoo 20 @ 67611077d3ee).

describe('classification codes', () => {
  test('the selection has all 45 codes, in order', () => {
    expect(CLASSIFICATION_CODES).toHaveLength(45);
    expect(CLASSIFICATION_CODES[0]).toEqual({
      code: '001',
      label: '(001) Breastfeeding equipment ',
    });
    expect(CLASSIFICATION_CODES.find((entry) => entry.code === '004')?.label).toBe(
      '(004) Consolidated e-Invoice ',
    );
    expect(CLASSIFICATION_CODES[44].code).toBe('045');
    expect(CLASSIFICATION_LIST_ID).toBe('CLASS');
  });
});

describe('invoice line classification (account_move_line.py:28-37)', () => {
  test('once the invoice has a MyInvois state the line code is kept', () => {
    expect(
      lineClassificationCode({
        moveEdiState: 'valid',
        isDownpayment: true,
        productClassificationCode: '001',
        lineClassificationCode: '002',
      }),
    ).toBe('002');
    expect(
      lineClassificationCode({
        moveEdiState: 'valid',
        isDownpayment: false,
        productClassificationCode: '001',
      }),
    ).toBeNull();
  });

  test('a downpayment line has no product and defaults to 022', () => {
    expect(
      lineClassificationCode({
        isDownpayment: true,
        productClassificationCode: '001',
        lineClassificationCode: '002',
      }),
    ).toBe('022');
  });

  test('the product code wins over the line code before sending', () => {
    expect(
      lineClassificationCode({
        isDownpayment: false,
        productClassificationCode: '001',
        lineClassificationCode: '002',
      }),
    ).toBe('001');
    expect(
      lineClassificationCode({
        isDownpayment: false,
        productClassificationCode: null,
        lineClassificationCode: '002',
      }),
    ).toBe('002');
    expect(lineClassificationCode({ isDownpayment: false })).toBeNull();
  });
});

describe('commodity classification (account_edi_xml_ubl_my.py:535-567)', () => {
  test('consolidated documents and their refunds force 004', () => {
    expect(
      commodityClassificationCode({
        isConsolidated: true,
        isConsolidatedRefund: false,
        lineClassificationCode: '001',
        productClassificationCode: '002',
      }),
    ).toBe('004');
    expect(
      commodityClassificationCode({
        isConsolidated: false,
        isConsolidatedRefund: true,
        lineClassificationCode: '001',
      }),
    ).toBe('004');
  });

  test('otherwise the line code wins over the product code', () => {
    expect(
      commodityClassificationCode({
        isConsolidated: false,
        isConsolidatedRefund: false,
        lineClassificationCode: '001',
        productClassificationCode: '002',
      }),
    ).toBe('001');
    expect(
      commodityClassificationCode({
        isConsolidated: false,
        isConsolidatedRefund: false,
        productClassificationCode: '002',
      }),
    ).toBe('002');
    expect(
      commodityClassificationCode({ isConsolidated: false, isConsolidatedRefund: false }),
    ).toBeNull();
  });
});
