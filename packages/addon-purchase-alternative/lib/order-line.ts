// Pure ports of Odoo 20 purchase_alternative purchase.order.line behavior.
// Source: odoo-old/addons/purchase_alternative/models/purchase.py
//   _compute_price_total_cc   :178-181
//   action_clear_quantities   :183-196
//   action_choose             :198-210
//
// Lines are plain values; the caller owns the ORM writes and the client
// notifications. `price_total_cc` is the company-currency subtotal.

import { computePrice, type UnitOfMeasure } from '@odoo/addon-uom';

import {
  NOTHING_TO_CLEAR_MESSAGE,
  NOTHING_TO_CLEAR_TITLE,
  SOME_NOT_CLEARED_MESSAGE,
  SOME_NOT_CLEARED_TITLE,
  isLockedOrderLineState,
} from './selection';

export interface Notification {
  readonly title: string;
  readonly message: string;
}

/**
 * _compute_price_total_cc (purchase.py:178-181): the subtotal in company
 * currency. Odoo divides by currency_rate without a guard, so a zero rate
 * raises here too instead of yielding Infinity.
 */
export function computePriceTotalCc(priceSubtotal: number, currencyRate: number): number {
  if (currencyRate === 0) {
    throw new Error('float division by zero: currency_rate');
  }
  return priceSubtotal / currencyRate;
}

export interface TenderLine {
  readonly id: number;
  readonly productId: number;
  readonly productQty: number;
  /** price_total_cc: the company-currency subtotal. */
  readonly priceTotalCc: number;
  /** uom_id of the line. */
  readonly uom: UnitOfMeasure;
  /** uom_id of the product. */
  readonly productUom: UnitOfMeasure | null;
  /** date_planned as an Odoo datetime string (sortable as text). */
  readonly datePlanned: string;
  readonly state: string;
}

export interface TenderBestLines {
  readonly bestPriceIds: readonly number[];
  readonly bestDateIds: readonly number[];
  readonly bestPriceUnitIds: readonly number[];
}

/**
 * get_tender_best_lines (purchase.py:113-163): per product, the lines with the
 * lowest company-currency subtotal, the earliest planned date and the lowest
 * unit price (converted to the product unit with addon-uom computePrice).
 * Lines without quantity or subtotal, and cancelled or confirmed lines, are
 * skipped. Odoo returns `list(set)`; ids are sorted here for determinism.
 */
export function getTenderBestLines(lines: readonly TenderLine[]): TenderBestLines {
  const bestPriceLines = new Map<number, TenderLine[]>();
  const bestDateLines = new Map<number, TenderLine[]>();
  const bestPriceUnitLines = new Map<number, TenderLine[]>();

  for (const line of lines) {
    if (!line.productQty || !line.priceTotalCc || isLockedOrderLineState(line.state)) {
      continue;
    }

    const priceLines = bestPriceLines.get(line.productId);
    if (!priceLines || priceLines.length === 0) {
      bestPriceLines.set(line.productId, [line]);
      bestPriceUnitLines.set(line.productId, [line]);
    } else {
      const currentPriceLine = priceLines[0]!;
      const priceUnit = computePrice(
        line.priceTotalCc / line.productQty,
        line.uom,
        line.productUom,
      );

      const unitLines = bestPriceUnitLines.get(line.productId)!;
      const currentUnitLine = unitLines[0]!;
      const currentPriceUnit = computePrice(
        currentUnitLine.priceTotalCc / currentUnitLine.productQty,
        currentUnitLine.uom,
        line.productUom,
      );

      if (currentPriceLine.priceTotalCc > line.priceTotalCc) {
        bestPriceLines.set(line.productId, [line]);
      } else if (currentPriceLine.priceTotalCc === line.priceTotalCc) {
        priceLines.push(line);
      }
      if (currentPriceUnit > priceUnit) {
        bestPriceUnitLines.set(line.productId, [line]);
      } else if (currentPriceUnit === priceUnit) {
        unitLines.push(line);
      }
    }

    const dateLines = bestDateLines.get(line.productId);
    if (!dateLines || dateLines.length === 0) {
      bestDateLines.set(line.productId, [line]);
    } else if (dateLines[0]!.datePlanned > line.datePlanned) {
      bestDateLines.set(line.productId, [line]);
    } else if (dateLines[0]!.datePlanned === line.datePlanned) {
      dateLines.push(line);
    }
  }

  const flatten = (groups: Map<number, TenderLine[]>): number[] =>
    [...new Set([...groups.values()].flatMap((group) => group.map((line) => line.id)))].sort(
      (left, right) => left - right,
    );

  return {
    bestPriceIds: flatten(bestPriceLines),
    bestDateIds: flatten(bestDateLines),
    bestPriceUnitIds: flatten(bestPriceUnitLines),
  };
}

export interface ClearableLine {
  readonly id: number;
  readonly state: string;
}

export interface ClearQuantitiesPlan {
  readonly zeroedLineIds: readonly number[];
  /** The "some not cleared" notification, or null when every line cleared. */
  readonly notification: Notification | null;
}

/**
 * action_clear_quantities (purchase.py:183-196): zero the lines that are not
 * cancelled or confirmed; when some were skipped, Odoo notifies.
 */
export function planClearQuantities(lines: readonly ClearableLine[]): ClearQuantitiesPlan {
  const zeroedLineIds = lines
    .filter((line) => !isLockedOrderLineState(line.state))
    .map((line) => line.id);
  return {
    zeroedLineIds,
    notification:
      zeroedLineIds.length < lines.length
        ? { title: SOME_NOT_CLEARED_TITLE, message: SOME_NOT_CLEARED_MESSAGE }
        : null,
  };
}

export interface ChoiceLine extends ClearableLine {
  readonly productId: number;
  readonly productQty: number;
}

export interface ChooseLinesInput {
  /** order_id | order_id.alternative_po_ids order lines. */
  readonly relatedLines: readonly ChoiceLine[];
  /** product_id ids of the chosen lines. */
  readonly chosenProductIds: readonly number[];
  /** Ids of the chosen lines themselves. */
  readonly chosenLineIds: readonly number[];
}

export type ChooseLinesPlan =
  | {
      readonly kind: 'clear';
      readonly zeroedLineIds: readonly number[];
      readonly notification: Notification | null;
    }
  | { readonly kind: 'nothing'; readonly notification: Notification };

/**
 * action_choose (purchase.py:198-210): clear the quantities of the other lines
 * of the same products, or notify that there is nothing to clear. The chosen
 * lines and lines without a quantity are left alone, and a line keeps its
 * price unit because only the quantity is cleared.
 */
export function planChooseLines(input: ChooseLinesInput): ChooseLinesPlan {
  const chosenProducts = new Set(input.chosenProductIds);
  const chosenLines = new Set(input.chosenLineIds);
  const candidates = input.relatedLines.filter(
    (line) =>
      Boolean(line.productQty) && chosenProducts.has(line.productId) && !chosenLines.has(line.id),
  );
  if (candidates.length === 0) {
    return {
      kind: 'nothing',
      notification: { title: NOTHING_TO_CLEAR_TITLE, message: NOTHING_TO_CLEAR_MESSAGE },
    };
  }
  return { kind: 'clear', ...planClearQuantities(candidates) };
}
