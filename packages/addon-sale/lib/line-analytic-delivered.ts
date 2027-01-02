import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

export interface SaleLineAnalyticGroup {
  readonly lineId: bigint;
  readonly sourceUom: UnitOfMeasure | null;
  readonly lineUom: UnitOfMeasure | null;
  readonly unitAmountSum: number;
  readonly moveLineCountDistinct: number;
  readonly count: number;
}

export interface SaleLineAnalyticDeliveredInput {
  readonly groups: readonly SaleLineAnalyticGroup[];
  readonly digits: number;
}

// Pinned sale_order_line.py:1215-1249, grouped arithmetic :1236-1249.
// Callers supply ordered normalized groups, resolved units/precision and access.
export function computeSaleLineAnalyticDeliveredQty(
  input: SaleLineAnalyticDeliveredInput,
): ReadonlyMap<bigint, number> {
  const result = new Map<bigint, number>();
  for (const group of input.groups) {
    const sourceUom = group.sourceUom;
    if (sourceUom === null) continue;
    const qty =
      group.moveLineCountDistinct === 1 && group.count > 1
        ? group.unitAmountSum / group.count
        : group.unitAmountSum;
    const converted = computeQuantity(sourceUom, qty, group.lineUom, {
      digits: input.digits,
      roundingMethod: 'HALF-UP',
    });
    let total = result.get(group.lineId) ?? 0;
    total += converted;
    result.set(group.lineId, total);
  }
  return result;
}
