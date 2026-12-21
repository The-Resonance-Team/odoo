import { describe, expect, test } from 'bun:test';

import {
  DO_ISR_TYPES,
  DO_PAYMENT_TYPES,
  DO_PAYMENT_TYPE_DEFAULT,
  DO_PURCHASE_TYPES,
  DO_PURCHASE_TYPE_DEFAULT,
  doNcf,
} from '@odoo/addon-l10n-do';

describe('DGII 606 selections', () => {
  test('the purchase, payment and ISR selections keep their values and order', () => {
    expect(DO_PURCHASE_TYPES.map((v) => v.value)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      '11',
    ]);
    expect(DO_PAYMENT_TYPES.map((v) => v.value)).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    expect(DO_ISR_TYPES.map((v) => v.value)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    expect(DO_PURCHASE_TYPES[8]!.label).toBe(
      '9 - Purchases and Expenses Part of the Cost of Sales',
    );
    expect(DO_ISR_TYPES[0]!.label).toBe('1 - Rentals');
  });

  test('field defaults are the Odoo selection defaults', () => {
    expect(DO_PURCHASE_TYPE_DEFAULT).toBe('9');
    expect(DO_PAYMENT_TYPE_DEFAULT).toBe('2');
    expect(DO_PURCHASE_TYPES.some((v) => v.value === DO_PURCHASE_TYPE_DEFAULT)).toBe(true);
    expect(DO_PAYMENT_TYPES.some((v) => v.value === DO_PAYMENT_TYPE_DEFAULT)).toBe(true);
  });
});

describe('doNcf', () => {
  test('uses the fiscal document number when the move uses documents', () => {
    expect(doNcf({ useDocuments: true, documentNumber: 'E310000000001', ref: 'REF' })).toBe(
      'E310000000001',
    );
    expect(doNcf({ useDocuments: true, documentNumber: null })).toBe('');
  });

  test('falls back to the reference without documents', () => {
    expect(doNcf({ useDocuments: false, documentNumber: 'E31', ref: 'INV/2026/1' })).toBe(
      'INV/2026/1',
    );
    expect(doNcf({ useDocuments: false })).toBe('');
  });
});
