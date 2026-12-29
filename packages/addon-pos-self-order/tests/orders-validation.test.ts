import { describe, expect, test } from 'bun:test';

import { COMMAND, checkPosOrderLines } from '../orders';
import type { CheckOrderLinesContext, PosProductFacts } from '../orders';

const product: PosProductFacts = {
  id: 10,
  productTmplId: 100,
  variantAttributeValueIds: [1],
  attributeLines: [
    {
      id: 1,
      attributeId: 1,
      createVariant: 'always',
      displayType: 'radio',
      values: [{ id: 1 }],
    },
    {
      id: 2,
      attributeId: 2,
      createVariant: 'no_variant',
      displayType: 'radio',
      values: [{ id: 2, active: false }, { id: 3 }],
    },
    {
      id: 3,
      attributeId: 3,
      createVariant: 'no_variant',
      displayType: 'radio',
      values: [{ id: 4 }, { id: 5 }],
    },
    {
      id: 4,
      attributeId: 4,
      createVariant: 'no_variant',
      displayType: 'multi',
      values: [{ id: 6 }, { id: 7 }],
    },
    {
      id: 5,
      attributeId: 5,
      createVariant: 'no_variant',
      displayType: 'radio',
      values: [{ id: 8 }],
    },
  ],
  attributeExclusions: { 8: [1] },
  taxIds: [50],
};

const ptavs = [
  { id: 1, productTmplId: 100 },
  { id: 2, productTmplId: 100 },
  { id: 3, productTmplId: 100 },
  { id: 4, productTmplId: 100 },
  { id: 5, productTmplId: 100 },
  { id: 6, productTmplId: 100 },
  { id: 7, productTmplId: 100 },
  { id: 8, productTmplId: 100 },
  { id: 9, productTmplId: 100 },
  { id: 10, productTmplId: 100 },
  { id: 99, productTmplId: 999 },
];

function makeContext(overrides: Partial<CheckOrderLinesContext> = {}): CheckOrderLinesContext {
  return {
    existingOrderId: 500,
    existingLineIds: [55],
    resolveProduct: (id) =>
      id === 10 ? product : id === 11 ? { ...product, variantAttributeValueIds: [10] } : undefined,
    resolvePtavs: (ids) =>
      ids
        .map((id) => ptavs.find((ptav) => ptav.id === id))
        .filter((ptav): ptav is (typeof ptavs)[number] => Boolean(ptav)),
    mapTaxes: () => [55],
    existingLineAttributeValueIds: () => [1, 2],
    ...overrides,
  };
}

function createLine(data: Record<string, unknown>, productId = 10) {
  return [COMMAND.CREATE, 0, { product_id: productId, qty: 1, ...data }];
}

describe('checkPosOrderLines', () => {
  // Odoo tests: test_self_order_sibling_ptav.py, test_self_order_combo.py.
  test('delete, unlink and foreign update commands', () => {
    const ctx = makeContext();
    expect(checkPosOrderLines(ctx, [COMMAND.DELETE, 55])).toEqual([COMMAND.DELETE, 55]);
    expect(checkPosOrderLines(ctx, [COMMAND.UNLINK, 55])).toEqual([COMMAND.UNLINK, 55]);
    expect(checkPosOrderLines(ctx, [COMMAND.DELETE, 99])).toEqual([]);
    expect(checkPosOrderLines(ctx, [COMMAND.UPDATE, 999, { product_id: 10, qty: 1 }])).toEqual([]);
    expect(checkPosOrderLines(ctx, [COMMAND.LINK, 55])).toEqual([]);
  });

  test('create builds a server-priced safe line', () => {
    const result = checkPosOrderLines(
      makeContext(),
      createLine({
        product_id: 10,
        qty: 2,
        attribute_value_ids: [1, 3],
        price_unit: 9999,
        price_extra: 9999,
        price_subtotal: 9999,
        price_subtotal_incl: 9999,
        combo_line_ids: [1, 'x', 2],
        uuid: 'u1',
        combo_id: 7,
      }),
    );
    expect(result[0]).toBe(COMMAND.CREATE);
    expect(result[1]).toBe(0);
    expect(result[2]).toMatchObject({
      product_id: 10,
      qty: 2,
      tax_ids: [55],
      attribute_value_ids: [1, 3],
      price_unit: 9999,
      price_subtotal: 0,
      price_subtotal_incl: 0,
      order_id: 500,
      combo_id: 7,
      uuid: 'u1',
      combo_line_ids: [1, 2],
    });
  });

  test('quantity must be finite and strictly positive', () => {
    const ctx = makeContext();
    for (const qty of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, true, '1']) {
      expect(() => checkPosOrderLines(ctx, createLine({ qty }))).toThrow('Invalid quantity');
    }
    expect(() => checkPosOrderLines(ctx, [COMMAND.CREATE, 0, { product_id: 10 }])).toThrow(
      'Invalid quantity',
    );
    expect(
      checkPosOrderLines(ctx, [
        COMMAND.UPDATE,
        55,
        { product_id: 10, attribute_value_ids: [1] },
      ])[0],
    ).toBe(COMMAND.UPDATE);
  });

  test('sibling, archived and foreign-template attributes are refused', () => {
    const ctx = makeContext();
    expect(() => checkPosOrderLines(ctx, createLine({ attribute_value_ids: [1, 9] }))).toThrow(
      'Invalid product attribute',
    );
    expect(() => checkPosOrderLines(ctx, createLine({ attribute_value_ids: [1, 2] }))).toThrow(
      'Invalid product attribute',
    );
    expect(() => checkPosOrderLines(ctx, createLine({ attribute_value_ids: [99] }))).toThrow(
      'Invalid product attribute',
    );
    // An archived no_variant value stays valid on the existing updated line.
    const update = checkPosOrderLines(ctx, [
      COMMAND.UPDATE,
      55,
      { product_id: 10, qty: 2, attribute_value_ids: [1, 2] },
    ]);
    expect(update[2]).toMatchObject({ attribute_value_ids: [1, 2], order_id: 500 });
  });

  test('no_variant single display type and exclusion rules', () => {
    const ctx = makeContext();
    expect(() => checkPosOrderLines(ctx, createLine({ attribute_value_ids: [1, 4, 5] }))).toThrow(
      'Invalid product configuration',
    );
    expect(() => checkPosOrderLines(ctx, createLine({ attribute_value_ids: [1, 8] }))).toThrow(
      'Invalid product configuration',
    );
    const multi = checkPosOrderLines(ctx, createLine({ attribute_value_ids: [1, 6, 7] }));
    expect(multi[2]).toMatchObject({ attribute_value_ids: [1, 6, 7] });
    // The exclusion targets Premium only: Budget keeps the same discount value.
    const budget = checkPosOrderLines(ctx, createLine({ attribute_value_ids: [10, 8] }, 11));
    expect(budget[2]).toMatchObject({ attribute_value_ids: [10, 8] });
  });

  test('unknown product is refused', () => {
    expect(() => checkPosOrderLines(makeContext(), createLine({ qty: 1 }, 404))).toThrow(
      'Invalid product attribute',
    );
  });
});
