import { describe, expect, test } from 'bun:test';

import {
  checkComponentCostShares,
  computeCostShare,
  computeLineCostShare,
  prepareBomDoneValues,
  prepareLineDoneValues,
  roundLastLineDone,
  selectVariantBomLines,
  summarizeVariantBomLines,
  type BomDoneValues,
  type ComponentCostShareLine,
  type VariantBomLinesSummary,
} from '../index';

// Odoo 20 source: odoo-old/addons/purchase_mrp/models/mrp_bom.py.
// Odoo cases: test_anglo_saxon_valuation.py
//   test_kit_bom_cost_share_constraint_with_variants (:576-695),
//   test_kit_cost_share_variant_and_optional_lines (:883-970),
//   test_avco_purchase_nested_kit_explode_cost_share_backorder_2 (:819-881),
//   test_total_cost_share_rounded_to_precision (test_purchase_mrp_flow.py:1169-1190).

const sizeS = 1n;
const sizeM = 2n;
const sizeL = 3n;

function line(
  costShare: number,
  appliesToVariantIds?: readonly bigint[],
  productQty = 1,
): ComponentCostShareLine {
  return { costShare, productQty, appliesToVariantIds };
}

const UNIT_DIGITS = 2;

describe('checkComponentCostShares (mrp_bom.py:12-24)', () => {
  test('all-zero cost shares skip the check', () => {
    expect(
      checkComponentCostShares({
        lines: [line(0), line(0, [sizeS])],
        variantProductIds: [sizeS, sizeM],
        productUnitDigits: UNIT_DIGITS,
      }),
    ).toBeNull();
  });

  test('a negative cost share is rejected', () => {
    expect(
      checkComponentCostShares({
        lines: [line(10), line(-1)],
        variantProductIds: [sizeS],
        productUnitDigits: UNIT_DIGITS,
      }),
    ).toEqual({ code: 'negative-cost-share' });
  });

  test('a variant that only sees part of the 100% is invalid', () => {
    // 25 on S, 75 on M: the total is 100 but each variant sees 25 or 75.
    expect(
      checkComponentCostShares({
        lines: [line(25, [sizeS]), line(75, [sizeM])],
        variantProductIds: [sizeS, sizeM],
        productUnitDigits: UNIT_DIGITS,
      }),
    ).toEqual({ code: 'invalid-variant-total', variantProductId: sizeS, totalCostShare: 25 });
  });

  test('a variant-specific total of 105 is invalid', () => {
    // Blue sees 100 (25 + 75), Red sees 105 (30 + 75).
    expect(
      checkComponentCostShares({
        lines: [line(25, [1n]), line(30, [2n]), line(75)],
        variantProductIds: [1n, 2n],
        productUnitDigits: UNIT_DIGITS,
      }),
    ).toEqual({ code: 'invalid-variant-total', variantProductId: 2n, totalCostShare: 105 });
  });

  test('optional lines (zero quantity) are ignored', () => {
    expect(
      checkComponentCostShares({
        lines: [line(100), line(100, undefined, 0)],
        variantProductIds: [sizeS],
        productUnitDigits: UNIT_DIGITS,
      }),
    ).toBeNull();
  });

  test('a variant total of 100 or 0 is valid', () => {
    expect(
      checkComponentCostShares({
        lines: [line(35, [sizeS]), line(65, [sizeS]), line(0)],
        variantProductIds: [sizeS, sizeM],
        productUnitDigits: UNIT_DIGITS,
      }),
    ).toBeNull();
  });

  test('the total is rounded to two digits first', () => {
    // 99.99 + 0.01 = 100.00000000000001, rounded to 100.
    expect(
      checkComponentCostShares({
        lines: [line(99.99), line(0.01)],
        variantProductIds: [sizeS],
        productUnitDigits: UNIT_DIGITS,
      }),
    ).toBeNull();
  });
});

describe('computeCostShare (mrp_bom.py:41-58)', () => {
  // The BoM of test_kit_cost_share_variant_and_optional_lines: c1 25 (S),
  // c2 75 (S), c3 100 (M), c4 0 (L), c5 0 (all), c6 100 with qty 0 (all).
  const lines: readonly ComponentCostShareLine[] = [
    line(25, [sizeS]),
    line(75, [sizeS]),
    line(100, [sizeM]),
    line(0, [sizeL]),
    line(0),
    line(100, undefined, 0),
  ];

  function summaryFor(variant: bigint): VariantBomLinesSummary {
    return summarizeVariantBomLines(selectVariantBomLines(lines, variant, UNIT_DIGITS));
  }

  test('an explicit share is divided by 100', () => {
    const summary = summaryFor(sizeS);
    expect(summary).toEqual({ lineCount: 3, hasNonZeroCostShare: true });
    expect(computeCostShare(25, summary)).toBe(0.25);
    expect(computeCostShare(75, summary)).toBe(0.75);
  });

  test('a zero share stays zero when another line has a share', () => {
    expect(computeCostShare(0, summaryFor(sizeS))).toBe(0);
    expect(computeCostShare(0, summaryFor(sizeM))).toBe(0);
  });

  test('zero shares split evenly when no line has a share', () => {
    // L sees c4 and c5, both at 0: half each.
    expect(summaryFor(sizeL)).toEqual({ lineCount: 2, hasNonZeroCostShare: false });
    expect(computeCostShare(0, summaryFor(sizeL))).toBe(0.5);
  });

  test('a line with a share keeps it even when it is not applicable', () => {
    // c6 has a quantity of 0 so it is not in the variant lines, but it is
    // still exploded: its own share wins.
    expect(computeCostShare(100, summaryFor(sizeS))).toBe(1);
  });
});

describe('computeLineCostShare and roundLastLineDone (mrp_bom.py:26-31,70-76)', () => {
  const bomsDone: readonly BomDoneValues[] = [{ bomId: 1n, bomCostShare: 100 }];

  function lineShares(
    shares: readonly { costShare: number; summary: VariantBomLinesSummary }[],
    parent = bomsDone,
    bomId = 1n,
  ): readonly number[] {
    const done = shares.map(
      ({ costShare, summary }) =>
        [
          1n,
          {
            lineCostShare: computeLineCostShare({
              bomId,
              bomsDone: parent,
              costShare,
              variantSummary: summary,
            }),
          },
        ] as const,
    );
    return roundLastLineDone(done).map(([, values]) => values.lineCostShare);
  }

  test('the S variant totals 100 with c1, c2, c5 and c6', () => {
    const summary = { lineCount: 3, hasNonZeroCostShare: true };
    expect(
      lineShares([
        { costShare: 25, summary },
        { costShare: 75, summary },
        { costShare: 0, summary },
        { costShare: 100, summary },
      ]),
    ).toEqual([25, 75, 0, 0]);
  });

  test('the L variant splits evenly and the last line absorbs the rounding', () => {
    const summary = { lineCount: 2, hasNonZeroCostShare: false };
    expect(
      lineShares([
        { costShare: 0, summary },
        { costShare: 0, summary },
        { costShare: 100, summary },
      ]),
    ).toEqual([50, 50, 0]);
  });

  test('an empty explosion stays empty', () => {
    expect(roundLastLineDone([])).toEqual([]);
  });

  test('nested cost shares multiply down the boms_done chain', () => {
    // Super Kit 20/80 splits into Sub kit 25 and Component 75; the sub-kit
    // line has no explicit share and one applicable line.
    const oneZero = { lineCount: 1, hasNonZeroCostShare: false };
    const subKitUnderSuper = computeLineCostShare({
      bomId: 2n,
      bomsDone: [
        { bomId: 1n, bomCostShare: 100 },
        { bomId: 2n, bomCostShare: 20 },
      ],
      costShare: 0,
      variantSummary: oneZero,
    });
    const subKitUnderKit = computeLineCostShare({
      bomId: 2n,
      bomsDone: [
        { bomId: 1n, bomCostShare: 100 },
        { bomId: 3n, bomCostShare: 80 },
        { bomId: 2n, bomCostShare: 20 },
      ],
      costShare: 0,
      variantSummary: oneZero,
    });
    const componentUnderKit = computeLineCostShare({
      bomId: 3n,
      bomsDone: [
        { bomId: 1n, bomCostShare: 100 },
        { bomId: 3n, bomCostShare: 80 },
      ],
      costShare: 75,
      variantSummary: oneZero,
    });
    expect(subKitUnderSuper).toBe(20);
    expect(subKitUnderKit).toBe(20);
    expect(subKitUnderSuper + subKitUnderKit).toBe(40);
    expect(componentUnderKit).toBe(60);
  });

  test('done values carry the computed share next to super() values', () => {
    expect(prepareBomDoneValues({ qty: 2 }, 40)).toEqual({ qty: 2, bomCostShare: 40 });
    expect(prepareLineDoneValues({ qty: 3 }, 60)).toEqual({ qty: 3, lineCostShare: 60 });
  });

  test('an empty BoM line is worth 100', () => {
    expect(
      computeLineCostShare({
        bomId: null,
        bomsDone: [],
        costShare: 25,
        variantSummary: { lineCount: 0, hasNonZeroCostShare: false },
      }),
    ).toBe(100);
  });
});
