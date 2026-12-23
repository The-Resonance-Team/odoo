// Odoo 20 source: sale_loyalty/models/sale_order.py:382-416
// (_discountable_amount), :499-538 (cheapest line and discountable),
// :540-654 (specific discount lines and discountable);
// sale_loyalty/tests/test_program_numbers.py:296-619 and :1864-2222 (discount
// attribution per tax and line).
import { describe, expect, test } from 'bun:test';

import {
  computeDiscountableAmount,
  computeDiscountableCheapest,
  computeDiscountableSpecific,
  selectCheapestLineIds,
  selectSpecificDiscountableLineIds,
} from '../index';

import type { DiscountableLine, SpecificDiscountGroup } from '../index';

const lineA: DiscountableLine = {
  id: 1n,
  priceUnit: 100,
  productUomQty: 1,
  priceTotal: 120,
  discount: 0,
  taxKey: 'T20',
};
const lineB: DiscountableLine = { ...lineA, id: 2n, priceTotal: 30 };
const lineNegative: DiscountableLine = { ...lineA, id: 3n, priceTotal: -24 };

function group(overrides: Partial<SpecificDiscountGroup> = {}): SpecificDiscountGroup {
  return {
    lines: [{ id: 9n, taxKey: 'T20', priceTotal: 12 }],
    rewardType: 'discount',
    discountApplicability: 'order',
    discountMode: 'percent',
    discount: 10,
    isPaymentProgram: false,
    taxKey: 'T20',
    discountedLineIds: [],
    cheapestLineIds: [],
    ...overrides,
  };
}

describe('computeDiscountableAmount (_discountable_amount, sale_order.py:382-416)', () => {
  const input = {
    lines: [
      {
        line: lineA,
        rewardId: null,
        taxData: {
          totalExcluded: 100,
          taxes: [
            { id: 1n, amount: 20 },
            { id: 2n, amount: 10 },
          ],
        },
      },
    ],
    ignoredRewardIds: [],
    nonFixedTaxIds: [1n],
  };

  test('the excluded amount plus the non-fixed taxes only', () => {
    expect(computeDiscountableAmount(input)).toBe(120);
  });

  test('an ignored reward line is skipped', () => {
    expect(
      computeDiscountableAmount({
        ...input,
        lines: [{ ...input.lines[0], rewardId: 7n }],
        ignoredRewardIds: [7n],
      }),
    ).toBe(0);
  });

  test('a line without quantity or price unit is skipped', () => {
    expect(
      computeDiscountableAmount({
        ...input,
        lines: [{ ...input.lines[0], line: { ...lineA, productUomQty: 0 } }],
      }),
    ).toBe(0);
  });
});

describe('computeDiscountableCheapest (_discountable_cheapest, sale_order.py:520-538)', () => {
  test('no cheapest line has no discountable', () => {
    expect(computeDiscountableCheapest([])).toBeNull();
  });

  test('the price per unit and the untaxed amount per tax group', () => {
    const result = computeDiscountableCheapest([lineA]);
    expect(result).not.toBeNull();
    expect(result?.discountable).toBe(120);
    expect(result?.perTax.get('T20')).toBe(100);
  });

  test('the discount reduces the per-tax untaxed amount', () => {
    const result = computeDiscountableCheapest([{ ...lineA, discount: 10 }]);
    expect(result?.perTax.get('T20')).toBe(90);
  });
});

describe('computeDiscountableSpecific (_discountable_specific, sale_order.py:556-654)', () => {
  test('no applied discount leaves the full line amount', () => {
    const result = computeDiscountableSpecific({
      linesToDiscount: [lineA],
      orderLines: [lineA],
      discountGroups: [],
      rewardLineIds: [],
    });
    expect(result.discountable).toBe(120);
    expect(result.perTax.get('T20')).toBe(100);
  });

  test('a line outside the specific domain is not discountable', () => {
    const result = computeDiscountableSpecific({
      linesToDiscount: [],
      orderLines: [lineA, lineNegative],
      discountGroups: [],
      rewardLineIds: [],
    });
    expect(result.discountable).toBe(0);
  });

  test('a previous percent discount reduces the remaining amount', () => {
    const result = computeDiscountableSpecific({
      linesToDiscount: [lineA],
      orderLines: [lineA],
      discountGroups: [group()],
      rewardLineIds: [9n],
    });
    expect(result.discountable).toBe(108);
    expect(result.perTax.get('T20')).toBe(90);
  });

  test('a fixed discount consumes the non-common lines first', () => {
    const fixed = group({ discountMode: 'per_order' });
    const twoLines = computeDiscountableSpecific({
      linesToDiscount: [lineA],
      orderLines: [lineA, lineB],
      discountGroups: [fixed],
      rewardLineIds: [9n],
    });
    // The 12 fixed amount is taken from line B (30 -> 18), line A stays 120.
    expect(twoLines.discountable).toBe(120);

    const oneLine = computeDiscountableSpecific({
      linesToDiscount: [lineA],
      orderLines: [lineA],
      discountGroups: [fixed],
      rewardLineIds: [9n],
    });
    expect(oneLine.discountable).toBe(108);
  });

  test('a payment program consumes the group tax bucket', () => {
    const paymentGroup = group({
      discountMode: 'per_order',
      isPaymentProgram: true,
      taxKey: 'TPAY',
      lines: [{ id: 9n, taxKey: 'TPAY', priceTotal: 12 }],
    });
    expect(
      computeDiscountableSpecific({
        linesToDiscount: [lineA],
        orderLines: [lineA],
        discountGroups: [paymentGroup],
        rewardLineIds: [9n],
      }).discountable,
    ).toBe(108);
    expect(
      computeDiscountableSpecific({
        linesToDiscount: [lineA],
        orderLines: [lineA],
        discountGroups: [{ ...paymentGroup, isPaymentProgram: false }],
        rewardLineIds: [9n],
      }).discountable,
    ).toBe(120);
  });

  test('a cheapest percent discount divides by the line quantity', () => {
    const twoUnits: DiscountableLine = { ...lineA, productUomQty: 2, priceTotal: 240 };
    const result = computeDiscountableSpecific({
      linesToDiscount: [twoUnits],
      orderLines: [twoUnits],
      discountGroups: [
        group({ discountApplicability: 'cheapest', cheapestLineIds: [twoUnits.id] }),
      ],
      rewardLineIds: [9n],
    });
    expect(result.discountable).toBe(228);
  });
});

describe('cheapest and specific line selection (sale_order.py:499-554)', () => {
  const candidate = {
    id: 1n,
    rewardId: null,
    comboItemId: null,
    productUomQty: 1,
    priceUnit: 100,
    matchesRewardDomain: true,
    pricedLineIds: [1n],
  };

  test('the cheapest eligible line wins and expands its priced lines', () => {
    expect(
      selectCheapestLineIds({
        lines: [
          candidate,
          { ...candidate, id: 2n, priceUnit: 5, pricedLineIds: [2n, 20n] },
          { ...candidate, id: 3n, rewardId: 9n, priceUnit: 1 },
          { ...candidate, id: 4n, comboItemId: 9n, priceUnit: 1 },
          { ...candidate, id: 5n, productUomQty: 0, priceUnit: 1 },
          { ...candidate, id: 6n, priceUnit: 1, matchesRewardDomain: false },
        ],
        rewardDomainIsTrue: false,
      }),
    ).toEqual([2n, 20n]);
  });

  test('no eligible line is null', () => {
    expect(selectCheapestLineIds({ lines: [], rewardDomainIsTrue: true })).toBeNull();
  });

  test('a true domain matches every product', () => {
    expect(
      selectCheapestLineIds({
        lines: [{ ...candidate, matchesRewardDomain: false }],
        rewardDomainIsTrue: true,
      }),
    ).toEqual([1n]);
  });

  test('specific lines skip rewards, combo items and non-matching products', () => {
    expect(
      selectSpecificDiscountableLineIds({
        lines: [
          { ...candidate, pricedLineIds: [1n, 10n] },
          { ...candidate, id: 2n, rewardId: 9n },
          { ...candidate, id: 3n, comboItemId: 9n },
          { ...candidate, id: 4n, matchesRewardDomain: false },
        ],
        rewardDomainIsTrue: false,
      }),
    ).toEqual([1n, 10n]);
  });
});
