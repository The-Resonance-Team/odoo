// Pure delivery/service fee plans of pos_self_order. The account.tax base-line
// reduction and line subtotal/tax computations stay with the caller.
// Sources: odoo-old/addons/pos_self_order/controllers/orders.py:62-67,103-155;
// models/pos_order.py:435-526; static/src/app/services/self_order_service.js:285-301.

import { compareCurrencyAmounts } from '@odoo/pkg-currency';

/** Controller `_ensure_delivery_fee` add/remove decision (orders.py:103-133). */
export function planDeliveryFee(input: {
  readonly deliveryProductId: number | false | null;
  readonly freeDeliveryMinAmount: number;
  readonly ifaceTaxIncluded: string;
  readonly lines: readonly {
    readonly productId: number;
    readonly priceSubtotal: number;
    readonly priceSubtotalIncl: number;
  }[];
  readonly existingDeliveryLineIds: readonly number[];
}): { readonly removeDeliveryLines: boolean; readonly addDeliveryLine: boolean } {
  if (!input.deliveryProductId) {
    return { removeDeliveryLines: false, addDeliveryLine: false };
  }
  const nonDelivery = input.lines.filter((line) => line.productId !== input.deliveryProductId);
  const taxIncluded = input.ifaceTaxIncluded === 'total';
  const total = nonDelivery.reduce(
    (sum, line) => sum + (taxIncluded ? line.priceSubtotalIncl : line.priceSubtotal),
    0,
  );
  const deliveryIsFree =
    Boolean(input.freeDeliveryMinAmount) && total >= input.freeDeliveryMinAmount;
  if (deliveryIsFree) {
    return {
      removeDeliveryLines: input.existingDeliveryLineIds.length > 0,
      addDeliveryLine: false,
    };
  }
  return {
    removeDeliveryLines: false,
    addDeliveryLine: input.existingDeliveryLineIds.length === 0,
  };
}

/** JS `_shouldDeliveryBeFree` threshold comparison (self_order_service.js:285-301). */
export function isDeliveryFreeOrderTotal(
  freeDeliveryMinAmount: number | false | null,
  orderTotal: number,
): boolean {
  if (!freeDeliveryMinAmount) return false;
  return orderTotal >= freeDeliveryMinAmount;
}

/** Controller `_ensure_service_fee` presence plan (orders.py:135-155). */
export function planServiceFeePresence(input: {
  readonly serviceFeeProductId: number | false | null;
  readonly serviceFeeEnabled: boolean;
  readonly existingServiceFeeLineIds: readonly number[];
}): 'none' | 'create' | 'remove' {
  if (!input.serviceFeeProductId) return 'none';
  if (!input.serviceFeeEnabled) return 'remove';
  return input.existingServiceFeeLineIds.length === 0 ? 'create' : 'none';
}

/** `_compute_service_fee_price` inputs/decisions (pos_order.py:462-526). */
export function planServiceFeeComputation(input: {
  readonly serviceFeeEnabled: boolean;
  readonly serviceFeeProductId: number | false | null;
  readonly tipProductId: number | false | null;
  readonly serviceFeeType: 'percent' | 'fixed' | string;
  readonly serviceFeeAmount: number;
  readonly serviceFeeBasedOn: string;
  readonly lines: readonly { readonly id: number; readonly productId: number }[];
}): null | {
  readonly applicableLineIds: readonly number[];
  readonly existingServiceFeeLineIds: readonly number[];
  readonly removeAllServiceFeeLines: boolean;
  readonly amount: number;
  readonly clearDiscounts: boolean;
  readonly grouping: { readonly product_id: number | false | null };
} {
  if (!input.serviceFeeEnabled) return null;
  const existing = input.lines
    .filter((line) => line.productId === input.serviceFeeProductId)
    .map((line) => line.id);
  const applicable = input.lines.filter(
    (line) => line.productId !== input.serviceFeeProductId && line.productId !== input.tipProductId,
  );
  const amount =
    input.serviceFeeType === 'percent' ? input.serviceFeeAmount * 100 : input.serviceFeeAmount;
  return {
    applicableLineIds: applicable.map((line) => line.id),
    existingServiceFeeLineIds: existing,
    removeAllServiceFeeLines: applicable.length === 0,
    amount,
    clearDiscounts: input.serviceFeeBasedOn === 'pre_discount',
    grouping: { product_id: input.serviceFeeProductId },
  };
}

export interface ServiceFeeBaseLine {
  readonly price_unit: number;
  readonly tax_ids: readonly number[];
}

/** `_compute_service_fee_price` zip_longest assignment (pos_order.py:508-526). */
export function allocateServiceFeeLines(input: {
  readonly serviceFeeProductId: number | false | null;
  readonly serviceFeeProductName: string;
  readonly existingServiceFeeLineIds: readonly number[];
  readonly feeBaseLines: readonly ServiceFeeBaseLine[];
}): {
  readonly updates: readonly {
    readonly lineId: number | null;
    readonly qty: 1;
    readonly price_type: 'automatic';
    readonly price_unit: number;
    readonly tax_ids: readonly number[];
  }[];
  readonly surplusLineIds: readonly number[];
} {
  const updates: {
    lineId: number | null;
    qty: 1;
    price_type: 'automatic';
    price_unit: number;
    tax_ids: readonly number[];
  }[] = [];
  const length = Math.max(input.feeBaseLines.length, input.existingServiceFeeLineIds.length);
  const surplus: number[] = [];
  for (let index = 0; index < length; index += 1) {
    const baseLine = input.feeBaseLines[index];
    const lineId = input.existingServiceFeeLineIds[index] ?? null;
    if (!baseLine) {
      if (lineId !== null) surplus.push(lineId);
      continue;
    }
    updates.push({
      lineId,
      qty: 1,
      price_type: 'automatic',
      price_unit: baseLine.price_unit,
      tax_ids: [...baseLine.tax_ids],
    });
  }
  return { updates, surplusLineIds: surplus };
}

/** Controller `process_order` negative-line refusal (orders.py:62-67). */
export function hasNegativePricedLine(
  lines: readonly { readonly price_subtotal_incl: number }[],
  rounding: number,
): boolean {
  return lines.some((line) => compareCurrencyAmounts(line.price_subtotal_incl, 0, rounding) < 0);
}
