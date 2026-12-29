// Pure pos.order pricing and fee decisions. Combo pricing mirrors
// `_compute_combo_price`; delivery/service fee plans mirror the controller
// `_ensure_delivery_fee` / `_ensure_service_fee` and the pricing branch of
// `_compute_service_fee_price`. Tax computation and base-line target reduction
// stay with the tax engine / caller.
// Sources: odoo-old/addons/pos_self_order/models/pos_order.py:435-622;
// controllers/orders.py:62-67,103-155; static/src/app/services/card_utils.js:125-158.

import { roundCurrency } from '@odoo/pkg-currency';

export interface ComboInfo {
  readonly id: number;
  readonly qtyFree: number;
  readonly basePrice: number;
}

export interface ComboItemInfo {
  readonly id: number;
  readonly comboId: number;
  readonly extraPrice: number;
  readonly combo: ComboInfo;
}

export interface ComboChildLine {
  readonly qty: number;
  /** `line.combo_parent_id.qty`, defaulting to the parent line qty. */
  readonly parentQty?: number;
  readonly comboItem: ComboItemInfo;
  /** `line.attribute_value_ids`, each contributing its price_extra. */
  readonly attributeValues?: readonly { readonly priceExtra: number }[];
}

export interface ComputedComboChild {
  readonly priceUnit: number;
  readonly isFree: boolean;
  readonly isExtra: boolean;
}

/** `_compute_combo_price` (pos_order.py:528-622), parent line is free. */
export function computeComboPrices(input: {
  readonly parentQty: number;
  readonly parentListPrice: number;
  readonly children: readonly ComboChildLine[];
  readonly rounding?: number;
}): {
  readonly parentPriceUnit: 0;
  readonly children: readonly ComputedComboChild[];
} {
  const rounding = input.rounding ?? 0.01;
  const children = input.children;
  const freeIndices: number[] = [];
  const extraIndices: number[] = [];
  const groups = new Map<number, number[]>();
  children.forEach((child, index) => {
    const comboId = child.comboItem.comboId;
    const group = groups.get(comboId) ?? [];
    group.push(index);
    groups.set(comboId, group);
  });
  for (const indices of groups.values()) {
    let freeCount = 0;
    const maxFree = children[indices[0]!]!.comboItem.combo.qtyFree;
    for (const index of indices) {
      const line = children[index]!;
      const parentQty = line.parentQty ?? input.parentQty;
      const qtyPerLine = parentQty ? line.qty / parentQty : line.qty;
      const qtyFree = Math.max(0, maxFree - freeCount);
      const freeQty = Math.min(qtyPerLine, qtyFree);
      const extraQty = qtyPerLine - freeQty;
      if (freeQty > 0) {
        freeIndices.push(index);
        freeCount += freeQty;
      }
      if (extraQty > 0) extraIndices.push(index);
    }
  }
  const ratio = (line: ComboChildLine): number => {
    const parentQty = line.parentQty ?? input.parentQty;
    return parentQty ? line.qty / parentQty : line.qty;
  };
  const priceExtra = (line: ComboChildLine): number =>
    (line.attributeValues ?? []).reduce((sum, value) => sum + value.priceExtra, 0);
  const results: ComputedComboChild[] = children.map(() => ({
    priceUnit: 0,
    isFree: false,
    isExtra: false,
  }));
  const freeSet = new Set(freeIndices);
  const extraSet = new Set(extraIndices);
  const originalTotal = freeIndices
    .filter((index) => children[index]!.comboItem.combo.qtyFree > 0)
    .reduce(
      (sum, index) => sum + children[index]!.comboItem.combo.basePrice * ratio(children[index]!),
      0,
    );
  let remainingTotal = input.parentListPrice;
  freeIndices.forEach((index, position) => {
    const child = children[index]!;
    const comboItem = child.comboItem;
    const divisor = originalTotal || 1;
    let priceUnit = roundCurrency(
      (comboItem.combo.basePrice * input.parentListPrice) / divisor,
      rounding,
    );
    remainingTotal -= priceUnit * ratio(child);
    if (position === freeIndices.length - 1) {
      priceUnit += remainingTotal;
      remainingTotal = 0;
    }
    const totalPrice = priceUnit + priceExtra(child) + comboItem.extraPrice;
    results[index] = {
      priceUnit: totalPrice,
      isFree: freeSet.has(index),
      isExtra: extraSet.has(index),
    };
  });
  let extraOriginalTotal = 0;
  if (remainingTotal && extraIndices.length > 0) {
    extraOriginalTotal =
      extraIndices.reduce(
        (sum, index) => sum + children[index]!.comboItem.combo.basePrice * children[index]!.qty,
        0,
      ) || 1;
  }
  extraIndices.forEach((index, position) => {
    const child = children[index]!;
    const comboItem = child.comboItem;
    let priceUnit = roundCurrency(comboItem.combo.basePrice, rounding);
    if (extraOriginalTotal) {
      const remainingProportion = roundCurrency(
        (comboItem.combo.basePrice * input.parentListPrice) / extraOriginalTotal,
        rounding,
      );
      priceUnit += remainingProportion;
      remainingTotal -= remainingProportion * child.qty;
      if (position === extraIndices.length - 1) {
        priceUnit += remainingTotal / child.qty;
      }
    }
    results[index] = {
      priceUnit: priceUnit + priceExtra(child) + comboItem.extraPrice,
      isFree: freeSet.has(index),
      isExtra: extraSet.has(index),
    };
  });
  return { parentPriceUnit: 0, children: results };
}

/** JS card_utils.js:125-158 free/extra item split by combo qty_free. */
export function splitComboItemsFreeExtra<
  T extends {
    readonly qty: number;
    readonly comboItem: { readonly combo: { readonly id: number; readonly qtyFree: number } };
  },
>(
  items: readonly T[],
): {
  readonly freeItems: readonly (T & { readonly qty: number })[];
  readonly extraItems: readonly (T & { readonly qty: number })[];
} {
  const grouped = new Map<number, T[]>();
  for (const item of items) {
    const comboId = item.comboItem.combo.id;
    const group = grouped.get(comboId) ?? [];
    group.push(item);
    grouped.set(comboId, group);
  }
  const freeItems: (T & { readonly qty: number })[] = [];
  const extraItems: (T & { readonly qty: number })[] = [];
  for (const group of grouped.values()) {
    let freeCount = 0;
    const maxFree = group[0]!.comboItem.combo.qtyFree;
    for (const item of group) {
      const availableFreeQty = Math.max(0, maxFree - freeCount);
      const freeQty = Math.min(item.qty, availableFreeQty);
      const extraQty = item.qty - freeQty;
      if (freeQty > 0) {
        freeItems.push({ ...item, qty: freeQty });
        freeCount += freeQty;
      }
      if (extraQty > 0) extraItems.push({ ...item, qty: extraQty });
    }
  }
  return { freeItems, extraItems };
}
