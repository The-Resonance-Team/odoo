import { describe, expect, test } from 'bun:test';

import { buildEtaItemData, type EtaPosLine } from '@odoo/addon-l10n-eg-edi-pos';

// Ported from odoo-old/addons/l10n_eg_edi_pos/models/pos_order.py:251-320 and
// tests/test_payload_builders.py (Odoo 20 @ 67611077d3ee). The tax amounts are
// what account.tax.compute_all would return; computing them is pkg-tax's job.

const vat = (taxAmount: number, id = 1) => ({
  id,
  etaCode: 't1_v009',
  amount: 14,
  amountType: 'percent' as const,
  taxAmount,
});

function line(overrides: Partial<EtaPosLine> = {}): EtaPosLine {
  return {
    priceUnit: 10,
    discount: 0,
    qty: 1,
    priceSubtotal: 10,
    priceSubtotalIncl: 11.4,
    taxes: [vat(1.4)],
    productId: 7,
    productName: 'Widget',
    itemCode: 'EG-1',
    uomCode: 'C62',
    ...overrides,
  };
}

describe('_l10n_eg_edi_pos_build_item_data (pos_order.py:251-320)', () => {
  test('a discount in (0, 100) computes the sale before discount and the discount block', () => {
    // test_discount_between_0_and_100_uses_discounted_price
    const result = buildEtaItemData(
      [line({ discount: 10, priceSubtotal: 9, priceSubtotalIncl: 10.26, taxes: [vat(1.26)] })],
      false,
    );
    const item = result.itemData[0]!;
    expect(item.netSale).toBe(9);
    expect(item.totalSale).toBe(10);
    expect(item.unitPrice).toBe(10);
    expect(item.commercialDiscountData).toEqual([
      { amount: 1, description: '10.0% Discount', rate: 10 },
    ]);
    expect(result.totals).toEqual({
      total: 10.26,
      totalNet: 9,
      totalDiscount: 1,
      totalSale: 10,
      totalExtraDiscount: 0,
    });
    expect(result.taxTotals).toEqual([{ taxType: 'T1', amount: 1.26 }]);
  });

  test('discount 0 and 100 keep a rate of 1 (no division by zero)', () => {
    // test_discount_at_zero_or_100_uses_full_price
    const none = buildEtaItemData([line()], false).itemData[0]!;
    expect(none.netSale).toBe(10);
    expect(none.totalSale).toBe(10);
    expect(none.commercialDiscountData).toEqual([]);

    const full = buildEtaItemData(
      [line({ discount: 100, priceSubtotal: 0, priceSubtotalIncl: 0, taxes: [vat(0)] })],
      false,
    ).itemData[0]!;
    expect(full.netSale).toBe(0);
    expect(full.totalSale).toBe(0);
    expect(full.commercialDiscountData).toEqual([
      { amount: 0, description: '100.0% Discount', rate: 100 },
    ]);
  });

  test('several taxes produce one taxable item each, a fixed tax with rate 0', () => {
    // test_multi_tax_line_produces_separate_taxable_items
    const result = buildEtaItemData(
      [
        line({
          priceUnit: 100,
          priceSubtotal: 100,
          priceSubtotalIncl: 124,
          taxes: [
            vat(14),
            { id: 2, etaCode: 't3_tbl02', amount: 10, amountType: 'fixed', taxAmount: 10 },
          ],
        }),
      ],
      false,
    );
    expect(result.itemData[0]!.taxableItems).toEqual([
      { taxType: 'T1', amount: 14, subType: 'V009', rate: 14 },
      { taxType: 'T3', amount: 10, subType: 'TBL02', rate: 0 },
    ]);
    expect(result.taxTotals).toEqual([
      { taxType: 'T1', amount: 14 },
      { taxType: 'T3', amount: 10 },
    ]);
    expect(result.totals.total).toBe(124);
  });

  test('tax totals accumulate unrounded per tax id and round once at the end', () => {
    const lines = [line({ taxes: [vat(1.234567)] }), line({ taxes: [vat(1.234567)] })];
    const result = buildEtaItemData(lines, false);
    expect(result.itemData.map((item) => item.taxableItems[0]!.amount)).toEqual([1.23457, 1.23457]);
    expect(result.taxTotals).toEqual([{ taxType: 'T1', amount: 2.46913 }]);
  });

  test('a negative line on a sale becomes a global discount with a rate on net sales', () => {
    // test_negative_line_routed_to_global_discounts
    const result = buildEtaItemData(
      [
        line(),
        line({
          priceUnit: -3,
          priceSubtotal: -3,
          priceSubtotalIncl: -3.42,
          productName: 'Discount product',
          taxes: [vat(-0.42)],
        }),
      ],
      false,
    );
    expect(result.itemData).toHaveLength(1);
    expect(result.globalDiscounts).toEqual([
      { amount: 3.42, description: 'Discount product', rate: 34.2 },
    ]);
    expect(result.totals.totalExtraDiscount).toBe(3.42);
    expect(result.totals.total).toBe(11.4);
  });

  test('a global discount rate is 0 when there is no net sale', () => {
    const result = buildEtaItemData(
      [line({ priceUnit: -3, priceSubtotal: -3, priceSubtotalIncl: -3.42, taxes: [] })],
      false,
    );
    expect(result.itemData).toEqual([]);
    expect(result.globalDiscounts).toEqual([{ amount: 3.42, description: 'Widget', rate: 0 }]);
  });

  test('on a refund a negative line stays in the item data', () => {
    // test_refund_negative_line_stays_in_item_data
    const result = buildEtaItemData(
      [
        line({
          priceUnit: -3,
          qty: -1,
          priceSubtotal: -3,
          priceSubtotalIncl: -3.42,
          taxes: [vat(-0.42)],
        }),
      ],
      true,
    );
    expect(result.itemData).toHaveLength(1);
    expect(result.globalDiscounts).toEqual([]);
    expect(result.itemData[0]!.quantity).toBe(1);
    expect(result.itemData[0]!.unitPrice).toBe(-3);
    expect(result.totals.total).toBe(3.42);
  });

  test('prefers full_product_name and maps unset codes to empty strings', () => {
    const result = buildEtaItemData(
      [
        line({
          fullProductName: 'Widget (Large)',
          itemCode: null,
          uomCode: undefined,
        }),
      ],
      false,
    );
    const item = result.itemData[0]!;
    expect(item.description).toBe('Widget (Large)');
    expect(item.itemCode).toBe('');
    expect(item.unitType).toBe('');
    expect(item.internalCode).toBe('7');
    expect(item.itemType).toBe('GS1');
  });
});
