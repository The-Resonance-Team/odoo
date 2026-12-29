// Odoo 20 source: odoo-old/addons/sale_service/models/sale_order_line.py
// (pinned 67611077d3ee), _compute_display_name and _additional_name_per_id.
import { describe, expect, test } from 'bun:test';

import type { AdditionalNameLine, ServiceLineDisplayLine } from '../index';

import { computeAdditionalNamePerId, planServiceLineDisplayNames } from '../index';

const serviceLine: ServiceLineDisplayLine = {
  id: 1,
  isService: true,
  orderName: 'SO001',
  productDisplayName: 'Consulting',
  partnerName: 'Azure Interior',
  priceUnit: 100,
  currency: 'EUR',
};

function additionalLine(overrides: Partial<AdditionalNameLine> = {}): AdditionalNameLine {
  return {
    id: 1,
    orderId: 10,
    productId: 20,
    isService: true,
    priceUnit: 50,
    ...overrides,
  };
}

describe('planServiceLineDisplayNames (_compute_display_name, :39-53)', () => {
  test('without formatted_display_name every line keeps the base compute', () => {
    const plan = planServiceLineDisplayNames([serviceLine]);
    expect(plan.displayNames.size).toBe(0);
    expect(plan.baseLineIds).toEqual([1]);
  });

  test('a formatted service line is "order - product --(partner)--"', () => {
    const plan = planServiceLineDisplayNames([serviceLine], { formattedDisplayName: true });
    expect(plan.displayNames.get(1)).toBe('SO001 - Consulting --(Azure Interior)--');
    expect(plan.baseLineIds).toEqual([]);
  });

  test('with_price_unit appends the formatted unit price', () => {
    const plan = planServiceLineDisplayNames([serviceLine], {
      formattedDisplayName: true,
      withPriceUnit: true,
      formatAmount: (amount, currency) => `${currency as string} ${amount.toFixed(2)}`,
    });
    expect(plan.displayNames.get(1)).toBe(
      'SO001 - Consulting --(Azure Interior)-- --(EUR 100.00)--',
    );
  });

  test('with_price_unit without a formatter throws for a service line', () => {
    expect(() =>
      planServiceLineDisplayNames([serviceLine], {
        formattedDisplayName: true,
        withPriceUnit: true,
      }),
    ).toThrow('formatAmount is required when withPriceUnit is set');
  });

  test('with_price_unit without a formatter is fine when no line needs a price', () => {
    const plan = planServiceLineDisplayNames([{ ...serviceLine, isService: false }], {
      formattedDisplayName: true,
      withPriceUnit: true,
    });
    expect(plan.baseLineIds).toEqual([1]);
  });

  test('with_price_unit alone does not format: the context flag gates the override', () => {
    const plan = planServiceLineDisplayNames([serviceLine], { withPriceUnit: true });
    expect(plan.displayNames.size).toBe(0);
    expect(plan.baseLineIds).toEqual([1]);
  });

  test('a non-service line keeps the base compute', () => {
    const plan = planServiceLineDisplayNames(
      [{ ...serviceLine, id: 2, isService: false }, serviceLine],
      { formattedDisplayName: true },
    );
    expect(plan.displayNames.get(1)).toBe('SO001 - Consulting --(Azure Interior)--');
    expect(plan.displayNames.has(2)).toBe(false);
    expect(plan.baseLineIds).toEqual([2]);
  });

  test('mixed lines keep their order and no lines means no work', () => {
    expect(planServiceLineDisplayNames([], { formattedDisplayName: true })).toEqual({
      displayNames: new Map(),
      baseLineIds: [],
    });
  });
});

describe('computeAdditionalNamePerId (_additional_name_per_id, :64-79)', () => {
  const baseNames = new Map<number, string>([
    [1, '(Azure Interior)'],
    [2, '(Deco Addict)'],
  ]);
  const formatAmount = (amount: number) => amount.toFixed(2);

  test('without with_price_unit the base names are returned unchanged', () => {
    const names = computeAdditionalNamePerId([additionalLine()], { baseNames });
    expect(names).toEqual(baseNames);
  });

  test('hide_partner_ref drops the base names even without a price', () => {
    const names = computeAdditionalNamePerId([additionalLine()], {
      baseNames,
      hidePartnerRef: true,
    });
    expect(names).toEqual(new Map());
  });

  test('a group of one line is not suffixed', () => {
    const names = computeAdditionalNamePerId([additionalLine()], {
      baseNames,
      withPriceUnit: true,
      formatAmount,
    });
    expect(names.get(1)).toBe('(Azure Interior)');
  });

  test('a repeated all-service group of the same order and product is suffixed', () => {
    const names = computeAdditionalNamePerId(
      [additionalLine({ id: 1 }), additionalLine({ id: 2 })],
      { baseNames, withPriceUnit: true, formatAmount },
    );
    expect(names.get(1)).toBe('- 50.00 (Azure Interior)');
    expect(names.get(2)).toBe('- 50.00 (Deco Addict)');
  });

  test('without a base name the suffix is the price alone', () => {
    const names = computeAdditionalNamePerId(
      [additionalLine({ id: 3 }), additionalLine({ id: 4 })],
      { withPriceUnit: true, formatAmount },
    );
    expect(names.get(3)).toBe('- 50.00');
    expect(names.get(4)).toBe('- 50.00');
  });

  test('a group with a non-service line is not suffixed', () => {
    const names = computeAdditionalNamePerId(
      [additionalLine({ id: 1 }), additionalLine({ id: 2, isService: false })],
      { baseNames, withPriceUnit: true, formatAmount },
    );
    expect(names.get(1)).toBe('(Azure Interior)');
    expect(names.get(2)).toBe('(Deco Addict)');
  });

  test('different products or orders are different groups', () => {
    const names = computeAdditionalNamePerId(
      [
        additionalLine({ id: 1, productId: 20 }),
        additionalLine({ id: 2, productId: 21 }),
        additionalLine({ id: 3, productId: 20, orderId: 11 }),
      ],
      { baseNames, withPriceUnit: true, formatAmount },
    );
    expect(names.get(1)).toBe('(Azure Interior)');
    expect(names.get(2)).toBe('(Deco Addict)');
    expect(names.get(3)).toBeUndefined();
  });

  test('the formatter receives the line currency', () => {
    const seen: unknown[] = [];
    computeAdditionalNamePerId(
      [additionalLine({ id: 1, currency: 'EUR' }), additionalLine({ id: 2, currency: 'EUR' })],
      {
        withPriceUnit: true,
        formatAmount: (amount, currency) => {
          seen.push(currency);
          return String(amount);
        },
      },
    );
    expect(seen).toEqual(['EUR', 'EUR']);
  });

  test('with_price_unit without a formatter throws for a repeated service group', () => {
    expect(() =>
      computeAdditionalNamePerId([additionalLine({ id: 1 }), additionalLine({ id: 2 })], {
        withPriceUnit: true,
      }),
    ).toThrow('formatAmount is required when withPriceUnit is set');
  });

  test('with_price_unit without a formatter is fine when no group qualifies', () => {
    expect(computeAdditionalNamePerId([additionalLine()], { withPriceUnit: true })).toEqual(
      new Map(),
    );
  });
});
