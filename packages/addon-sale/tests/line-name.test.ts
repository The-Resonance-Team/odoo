// Odoo 20 source: odoo-old/addons/sale/models/sale_order_line.py:524-539
// (_compute_name), :541-569 (_get_sale_order_line_multiline_description_sale)
// and :621-651 (_get_downpayment_description).
import { describe, expect, test } from 'bun:test';

import { computeSaleLineName } from '../index';

describe('computeSaleLineName (_compute_name, sale_order_line.py:525-539)', () => {
  test('a product line joins description, variants and the linked-line option', () => {
    expect(
      computeSaleLineName({
        currentName: 'old',
        productId: 7,
        productDescriptionSale: 'A red desk',
        variantDescription: 'Color: red',
        hasLinkedLine: true,
        linkedLineProductDisplayName: 'Desk',
      }),
    ).toBe('A red desk\nColor: red\nOption for: Desk');
  });

  test('a combo item does not add the linked-line option', () => {
    expect(
      computeSaleLineName({
        currentName: 'old',
        productId: 7,
        productDescriptionSale: 'Combo part',
        hasLinkedLine: true,
        hasComboItem: true,
        linkedLineProductDisplayName: 'Combo',
      }),
    ).toBe('Combo part');
  });

  test('empty description parts are skipped', () => {
    expect(computeSaleLineName({ currentName: 'old', productId: 7 })).toBe('');
  });

  test('a productless non-downpayment line keeps its name', () => {
    expect(computeSaleLineName({ currentName: 'Keep me', productId: null })).toBe('Keep me');
  });

  test('a downpayment line takes its downpayment description', () => {
    expect(
      computeSaleLineName({
        currentName: 'old',
        productId: null,
        isDownpayment: true,
        downpaymentDescription: 'Down Payment (ref: SO/1 on 2026-01-01)',
      }),
    ).toBe('Down Payment (ref: SO/1 on 2026-01-01)');
  });
});
