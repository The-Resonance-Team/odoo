// Pure ports of the stock_delivery pay.on.delivery wizard decisions.
// Source: odoo-old/addons/stock_delivery/wizard/pay_on_delivery.py (pinned
// 67611077d3ee), lines cited per function.
// The wizard record, the sale order records and the re-validation stay with
// the caller.

export interface PayOnDeliveryPicking {
  readonly pickingId: bigint;
  /** location_dest_id.usage. */
  readonly locationDestUsage: string;
  /** sale_id.transaction_ids._filtered_pending_pay_on_delivery(). */
  readonly hasPendingPayOnDeliveryTransaction: boolean;
  /** sale_id.amount_unpaid. */
  readonly amountUnpaid: number;
  readonly saleOrderId: bigint | null;
}

/** `_compute_order_ids` (:15-27) selection: customer-destined pickings whose order still has a pending pay-on-delivery transaction and an amount due. */
export function selectPayOnDeliveryOrderIds(pickings: readonly PayOnDeliveryPicking[]): bigint[] {
  const orderIds: bigint[] = [];
  for (const picking of pickings) {
    if (
      picking.locationDestUsage !== 'customer' ||
      !picking.hasPendingPayOnDeliveryTransaction ||
      !picking.amountUnpaid ||
      picking.saleOrderId == null
    ) {
      continue;
    }
    if (!orderIds.includes(picking.saleOrderId)) orderIds.push(picking.saleOrderId);
  }
  return orderIds;
}

/**
 * `_compute_order_ids` (:20-27): more than one distinct currency on the
 * selected orders is an error, since the amount due cannot be summed.
 */
export function findMixedCurrencyError(
  currencyIds: readonly (bigint | null)[],
): 'mixedCurrencies' | null {
  const distinct = new Set(currencyIds.filter((currencyId) => currencyId != null));
  return distinct.size > 1 ? 'mixedCurrencies' : null;
}

/** `_compute_amount_to_collect` (:29-31): the sum of the orders' unpaid amounts. */
export function computeAmountToCollect(amountsUnpaid: readonly number[]): number {
  return amountsUnpaid.reduce((sum, amount) => sum + amount, 0);
}

export type ActionProceedPlan =
  | { readonly kind: 'true' }
  | {
      readonly kind: 'validate';
      readonly pickingIds: readonly bigint[];
      readonly context: { readonly skip_pay_on_delivery_notice: true };
    };

/**
 * `action_proceed` (:33-41): the pickings in context are re-validated with the
 * notice skipped, or True when there is none.
 */
export function planActionProceed(pickingIds: readonly bigint[]): ActionProceedPlan {
  if (pickingIds.length === 0) return { kind: 'true' };
  return {
    kind: 'validate',
    pickingIds: [...pickingIds],
    context: { skip_pay_on_delivery_notice: true },
  };
}
