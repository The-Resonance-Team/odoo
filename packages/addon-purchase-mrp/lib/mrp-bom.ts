// Pure ports of the Odoo 20 purchase_mrp extensions of mrp.bom and mrp.bom.line.
// Source: odoo-old/addons/purchase_mrp/models/mrp_bom.py.
// Recordsets, the ORM cache and field writes stay in the caller: a BoM line is
// plain values and _skip_bom_line is resolved by the caller per variant.

import { floatCompare, floatIsZero, floatRound } from '@odoo/addon-uom';

export interface ComponentCostShareLine {
  /** mrp.bom.line.cost_share, a percentage. */
  readonly costShare: number;
  /** mrp.bom.line.product_qty, in the line UoM. */
  readonly productQty: number;
  /**
   * The BoM product variants this line applies to, i.e. _skip_bom_line
   * resolved per variant. Omitted means the line applies to every variant.
   */
  readonly appliesToVariantIds?: readonly bigint[];
}

export interface ComponentCostShareCheckInput {
  /** mrp.bom.bom_line_ids. */
  readonly lines: readonly ComponentCostShareLine[];
  /** mrp.bom.product_tmpl_id.product_variant_ids. */
  readonly variantProductIds: readonly bigint[];
  /** decimal.precision('Product Unit'), for uom.uom.is_zero. */
  readonly productUnitDigits: number;
}

export type ComponentCostShareError =
  | { readonly code: 'negative-cost-share' }
  | {
      readonly code: 'invalid-variant-total';
      readonly variantProductId: bigint;
      readonly totalCostShare: number;
    };

/**
 * The purchase_mrp part of _check_bom_lines (mrp_bom.py:12-24): when any line
 * carries a cost share, none may be negative and every variant's applicable,
 * non-optional lines must total 0% or 100% after rounding to two digits.
 * Odoo raises UserError; the port returns the first error. The super() call
 * and the byproduct checks are addon-mrp's checkBomLines.
 */
export function checkComponentCostShares(
  input: ComponentCostShareCheckInput,
): ComponentCostShareError | null {
  // all(not bl.cost_share for bl in bom.bom_line_ids)
  if (input.lines.every((line) => !line.costShare)) return null;
  if (input.lines.some((line) => line.costShare < 0)) {
    return { code: 'negative-cost-share' };
  }
  for (const variantProductId of input.variantProductIds) {
    let totalCostShare = 0;
    for (const line of input.lines) {
      const applies =
        line.appliesToVariantIds === undefined ||
        line.appliesToVariantIds.includes(variantProductId);
      if (!applies) continue;
      if (floatIsZero(line.productQty, { precisionDigits: input.productUnitDigits })) {
        continue;
      }
      totalCostShare += line.costShare;
    }
    const rounded = floatRound(totalCostShare, { precisionDigits: 2 });
    if (rounded !== 0 && rounded !== 100) {
      return { code: 'invalid-variant-total', variantProductId, totalCostShare };
    }
  }
  return null;
}

/** The applicable, non-optional BoM lines of one variant. */
export function selectVariantBomLines(
  lines: readonly ComponentCostShareLine[],
  variantProductId: bigint,
  productUnitDigits: number,
): ComponentCostShareLine[] {
  return lines.filter(
    (line) =>
      (line.appliesToVariantIds === undefined ||
        line.appliesToVariantIds.includes(variantProductId)) &&
      !floatIsZero(line.productQty, { precisionDigits: productUnitDigits }),
  );
}

export interface VariantBomLinesSummary {
  /** len(variant_bom_lines). */
  readonly lineCount: number;
  /** any(not float_is_zero(bom_line.cost_share, precision_digits=2)). */
  readonly hasNonZeroCostShare: boolean;
}

/**
 * The cached part of _get_cost_share (mrp_bom.py:44-54): the count of the
 * variant's applicable lines and whether any of them has a non-zero share.
 */
export function summarizeVariantBomLines(
  variantLines: readonly ComponentCostShareLine[],
): VariantBomLinesSummary {
  return {
    lineCount: variantLines.length,
    hasNonZeroCostShare: variantLines.some(
      (line) => !floatIsZero(line.costShare, { precisionDigits: 2 }),
    ),
  };
}

/**
 * _get_cost_share (mrp_bom.py:41-58) for one line: an explicit share wins
 * (divided by 100); without any explicit share and with applicable lines, the
 * cost is split evenly between them.
 */
export function computeCostShare(costShare: number, summary: VariantBomLinesSummary): number {
  if (
    !floatIsZero(costShare, { precisionDigits: 2 }) ||
    summary.lineCount === 0 ||
    summary.hasNonZeroCostShare
  ) {
    return costShare / 100;
  }
  return 1 / summary.lineCount;
}

export interface BomDoneValues {
  /** The exploded BoM. */
  readonly bomId: bigint;
  /** The bom_cost_share addon-mrp's _prepare_bom_done_values produced. */
  readonly bomCostShare?: number;
}

export interface LineCostShareInput {
  /** mrp.bom.line.bom_id, or null for an empty recordset (Odoo's `if not self`). */
  readonly bomId: bigint | null;
  /** boms_done, in explosion order: (bom, values). */
  readonly bomsDone: readonly BomDoneValues[];
  /** mrp.bom.line.cost_share. */
  readonly costShare: number;
  /** The line's variant summary, see summarizeVariantBomLines. */
  readonly variantSummary: VariantBomLinesSummary;
}

/**
 * _get_line_cost_share (mrp_bom.py:70-76): an empty line is worth 100%. The
 * parent share is the bom_cost_share of the closest earlier boms_done entry of
 * the same BoM (default 100), multiplied by the line's own share.
 */
export function computeLineCostShare(input: LineCostShareInput): number {
  if (input.bomId === null) return 100;
  let parentCostShare = 100;
  for (let index = input.bomsDone.length - 1; index >= 0; index -= 1) {
    const done = input.bomsDone[index];
    if (done !== undefined && done.bomId === input.bomId) {
      parentCostShare = done.bomCostShare ?? 100;
      break;
    }
  }
  return parentCostShare * computeCostShare(input.costShare, input.variantSummary);
}

export interface LineDoneValues {
  /** mrp.bom.line._prepare_line_done_values result key. */
  readonly lineCostShare?: number;
}

export type LineDoneEntry = readonly [bigint, LineDoneValues];

/**
 * _round_last_line_done (mrp_bom.py:26-31): the last exploded line absorbs the
 * rounding error so the whole explosion totals 100%. Odoo only rewrites the
 * last entry when super() returned a non-empty result.
 */
export function roundLastLineDone(
  linesDone: readonly LineDoneEntry[],
): (readonly [bigint, LineDoneValues & { lineCostShare: number }])[] {
  if (linesDone.length === 0) return [];
  const result = linesDone.map(
    ([lineId, values]) =>
      [lineId, { ...values }] as readonly [bigint, LineDoneValues & { lineCostShare: number }],
  );
  const lastIndex = result.length - 1;
  const last = result[lastIndex];
  if (last === undefined) return [];
  const previousSum = result
    .slice(0, lastIndex)
    .reduce((sum, [, values]) => sum + (values.lineCostShare ?? 0), 0);
  result[lastIndex] = [last[0], { ...last[1], lineCostShare: 100 - previousSum }];
  return result;
}

/**
 * _prepare_bom_done_values (mrp_bom.py:60-63): the line's cost share is added
 * to the values produced by super().
 */
export function prepareBomDoneValues<T extends object>(
  values: T,
  bomCostShare: number,
): T & { bomCostShare: number } {
  return { ...values, bomCostShare };
}

/**
 * _prepare_line_done_values (mrp_bom.py:65-68): the line's cost share is added
 * to the values produced by super().
 */
export function prepareLineDoneValues<T extends object>(
  values: T,
  lineCostShare: number,
): T & { lineCostShare: number } {
  return { ...values, lineCostShare };
}

/**
 * The cost share comparison precision of stock.move._get_cost_ratio
 * (stock_move.py:29): Odoo compares shares at six digits.
 */
export function costShareEquals(left: number, right: number): boolean {
  return floatCompare(left, right, { precisionDigits: 6 }) === 0;
}
