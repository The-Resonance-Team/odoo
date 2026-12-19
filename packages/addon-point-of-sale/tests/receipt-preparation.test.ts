// Odoo 20 source: odoo-old/addons/point_of_sale/receipt/pos_order_receipt.py
// (_prepare_preparation_grouped_data :345-359, _split_receipts_per_product
// :361-411) and the service fee display of _order_receipt_generate_line_data
// :129-179. The combo case is tests/test_order_receipt.py
// test_split_per_product_preserves_combo_children.
import { describe, expect, test } from 'bun:test';

import {
  computeReceiptLineDisplayPrice,
  getServiceFeeDisplayInfo,
  preparePreparationGroupedData,
  splitReceiptsPerProduct,
} from '../index';

describe('preparation grouping and splitting (_prepare_preparation_grouped_data :345-359, _split_receipts_per_product :361-411)', () => {
  test('lines are grouped by group name and groups sorted by index', () => {
    const grouped = preparePreparationGroupedData({
      data: [
        { group: { name: 'B', index: 1 }, value: 1 },
        { group: { name: 'A', index: 2 }, value: 2 },
        { group: { name: 'B', index: 1 }, value: 3 },
      ],
    });
    expect(grouped.groupedData).toEqual([
      {
        name: 'B',
        index: 1,
        data: [
          { group: { name: 'B', index: 1 }, value: 1 },
          { group: { name: 'B', index: 1 }, value: 3 },
        ],
      },
      { name: 'A', index: 2, data: [{ group: { name: 'A', index: 2 }, value: 2 }] },
    ]);
  });

  test('without a group the change is returned unchanged', () => {
    const change = { data: [{ value: 1 }] };
    expect(preparePreparationGroupedData(change)).toBe(change);
  });

  test('a standalone line is split per unit', () => {
    const result = splitReceiptsPerProduct([
      { data: [{ uuid: 'a', quantity: 2, uomIsBaseUnit: true }] },
    ]);
    expect(result.map((receipt) => receipt.data)).toEqual([
      [{ uuid: 'a', quantity: 1, uomIsBaseUnit: true }],
      [{ uuid: 'a', quantity: 1, uomIsBaseUnit: true }],
    ]);
  });

  test('combo children stay with their parent on each ticket (Odoo test_split_per_product_preserves_combo_children)', () => {
    const result = splitReceiptsPerProduct([
      {
        data: [
          { uuid: 'p', quantity: 2, uomIsBaseUnit: true },
          { uuid: 'b', comboParentUuid: 'p', quantity: 2, uomIsBaseUnit: true },
          { uuid: 'c', comboParentUuid: 'p', quantity: 2, uomIsBaseUnit: true },
          { uuid: 'a', quantity: 2, uomIsBaseUnit: true },
        ],
      },
    ]);
    const comboTickets = result.filter((receipt) =>
      (receipt.data ?? []).some((line) => line.uuid === 'p'),
    );
    const standaloneTickets = result.filter((receipt) =>
      (receipt.data ?? []).some((line) => line.uuid === 'a'),
    );
    expect(comboTickets).toHaveLength(2);
    for (const ticket of comboTickets) {
      expect((ticket.data ?? []).map((line) => [line.uuid, line.quantity])).toEqual([
        ['p', 1],
        ['b', 1],
        ['c', 1],
      ]);
    }
    expect(standaloneTickets).toHaveLength(2);
    for (const ticket of standaloneTickets) {
      expect((ticket.data ?? []).map((line) => line.uuid)).toEqual(['a']);
    }
  });

  test('a weighted line or a non-base uom stays on one ticket', () => {
    expect(
      splitReceiptsPerProduct([{ data: [{ uuid: 'w', quantity: 2.5, uomIsBaseUnit: true }] }]),
    ).toHaveLength(1);
    expect(
      splitReceiptsPerProduct([{ data: [{ uuid: 'w', quantity: 2, uomIsBaseUnit: false }] }]),
    ).toHaveLength(1);
  });
});

describe('service fee display and line price (pos_order_receipt.py:129-179)', () => {
  const formatCurrency = (amount: number) => amount.toFixed(2);

  test('a percentage fee says which total it is taken from', () => {
    expect(
      getServiceFeeDisplayInfo({
        isPercent: true,
        serviceFeeAmount: 0.5,
        serviceFeeBasedOn: 'pre_discount',
        priceSubtotalIncl: 10,
        formatCurrency,
      }),
    ).toEqual({ amount: '50%', description: ' (before discount)' });
    expect(
      getServiceFeeDisplayInfo({
        isPercent: true,
        serviceFeeAmount: 0.5,
        serviceFeeBasedOn: 'post_discount',
        priceSubtotalIncl: 10,
        formatCurrency,
      }).description,
    ).toBe(' (after discount)');
  });

  test('a fixed fee shows its amount and no description', () => {
    expect(
      getServiceFeeDisplayInfo({
        isPercent: false,
        serviceFeeAmount: 2,
        serviceFeeBasedOn: 'pre_discount',
        priceSubtotalIncl: 5.8,
        formatCurrency,
      }),
    ).toEqual({ amount: '5.80', description: '' });
  });

  test('the displayed line price sums combo children on the displayed field', () => {
    expect(
      computeReceiptLineDisplayPrice({
        priceSubtotal: 8,
        priceSubtotalIncl: 10,
        comboLines: [
          { priceSubtotal: 4, priceSubtotalIncl: 5 },
          { priceSubtotal: 4, priceSubtotalIncl: 5 },
        ],
        ifaceTaxIncluded: 'total',
      }),
    ).toBe(20);
    expect(
      computeReceiptLineDisplayPrice({
        priceSubtotal: 8,
        priceSubtotalIncl: 10,
        comboLines: [{ priceSubtotal: 2, priceSubtotalIncl: 3 }],
        ifaceTaxIncluded: 'subtotal',
      }),
    ).toBe(10);
  });
});
