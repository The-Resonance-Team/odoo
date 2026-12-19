// Pure ports of the delivery payment extensions.
// Source: odoo-old/addons/delivery/ (pinned 67611077d3ee):
//   const.py DEFAULT_PAYMENT_METHOD_CODES                 :4
//   models/payment_method.py _get_pay_on_delivery_method_codes :9-11
//   models/payment_provider.py _get_default_payment_method_codes :16-21
//   models/payment_provider.py copy_data                  :23-32
//   models/payment_provider.py _find_available_providers :34-80
//   models/payment_provider.py _get_pay_on_delivery_provider_codes :82-84
//   models/payment_transaction.py _post_process           :10-15
//   models/payment_transaction.py _should_create_payment :17-25
//   models/payment_transaction.py _filtered_pending_pay_on_delivery :27-37
// The provider search, report object and order confirmation stay in the caller.

import { compareCurrencyAmounts } from '@odoo/pkg-currency';

/** The payment method codes of Cash on Delivery (const.py:4). */
export const DEFAULT_PAYMENT_METHOD_CODES: readonly string[] = ['cash_on_delivery'];

/** _get_pay_on_delivery_method_codes (:9-11): the "Pay on Delivery" method codes. */
export function getPayOnDeliveryMethodCodes(): ReadonlySet<string> {
  return new Set(DEFAULT_PAYMENT_METHOD_CODES);
}

/** _get_pay_on_delivery_provider_codes (:82-84): the "Pay on Delivery" provider codes. */
export function getPayOnDeliveryProviderCodes(): ReadonlySet<string> {
  return new Set(['cash_on_delivery']);
}

/**
 * _get_default_payment_method_codes (:16-21): Cash on Delivery keeps the
 * delivery defaults; any other custom mode defers to the super implementation.
 */
export function computeDefaultPaymentMethodCodes(input: {
  readonly customMode?: string | null;
  readonly superCodes: ReadonlySet<string>;
}): ReadonlySet<string> {
  if (input.customMode !== 'cash_on_delivery') return input.superCodes;
  return new Set(DEFAULT_PAYMENT_METHOD_CODES);
}

/** copy_data (:23-32): a Cash on Delivery provider copy is live. */
export function planProviderCopyData(input: {
  readonly customMode?: string | null;
  readonly valsList: readonly Record<string, unknown>[];
}): readonly Record<string, unknown>[] {
  if (input.customMode !== 'cash_on_delivery') return input.valsList;
  return input.valsList.map((vals) => ({ ...vals, is_live: true }));
}

/** _find_available_providers (:34-80): the reasons Cash on Delivery is refused. */
export function getCashOnDeliveryUnavailabilityReason(input: {
  readonly hasSaleOrder: boolean;
  readonly allowCashOnDelivery: boolean;
  readonly amount: number;
  readonly amountUnpaid: number;
  /** The order currency rounding. */
  readonly currencyRounding: number;
}): string | null {
  if (!input.hasSaleOrder) return 'Cash on delivery is only allowed if a sales order exists';
  if (!input.allowCashOnDelivery) return 'Cash on delivery not allowed by selected delivery method';
  if (compareCurrencyAmounts(input.amount, input.amountUnpaid, input.currencyRounding) < 0) {
    return 'Cash on delivery not allowed to pay less than the order remaining balance';
  }
  return null;
}

/** _find_available_providers (:34-80): split the providers and the report entry. */
export function filterAvailableProviders<T extends { readonly customMode?: string | null }>(input: {
  readonly providers: readonly T[];
  readonly reason: string | null;
}): {
  readonly availableProviders: readonly T[];
  readonly excludedProviders: readonly T[];
  readonly report: { readonly available: false; readonly reason: string } | null;
} {
  if (!input.reason) {
    return { availableProviders: input.providers, excludedProviders: [], report: null };
  }
  return {
    availableProviders: input.providers.filter(
      (provider) => provider.customMode !== 'cash_on_delivery',
    ),
    excludedProviders: input.providers.filter(
      (provider) => provider.customMode === 'cash_on_delivery',
    ),
    report: { available: false, reason: input.reason },
  };
}

/**
 * _filtered_pending_pay_on_delivery (:27-37): transactions whose method is a
 * Pay on Delivery one and that are still pending.
 */
export function filterPendingPayOnDelivery<
  T extends { readonly paymentMethodCode?: string | null; readonly state?: string | null },
>(
  transactions: readonly T[],
  methodCodes: ReadonlySet<string> = getPayOnDeliveryMethodCodes(),
): T[] {
  return transactions.filter(
    (transaction) =>
      transaction.state === 'pending' &&
      transaction.paymentMethodCode != null &&
      methodCodes.has(transaction.paymentMethodCode),
  );
}

/** _should_create_payment (:17-25): no payment for a pending Pay on Delivery transaction. */
export function shouldCreatePayment(
  superValue: boolean,
  pendingPayOnDeliveryCount: number,
): boolean {
  return superValue && pendingPayOnDeliveryCount === 0;
}

/**
 * _post_process (:10-15): a pending Pay on Delivery transaction confirms its
 * draft/sent sale orders (Odoo passes send_email=True). Returns the order ids.
 */
export function planPostProcess(input: {
  readonly transactions: readonly {
    readonly paymentMethodCode?: string | null;
    readonly state?: string | null;
    readonly saleOrderIds?: readonly bigint[];
  }[];
  readonly orders: readonly { readonly id: bigint; readonly state: string }[];
}): readonly bigint[] {
  const pending = filterPendingPayOnDelivery(input.transactions);
  const orderIds = pending.flatMap((transaction) => transaction.saleOrderIds ?? []);
  const states = new Map(input.orders.map((order) => [order.id, order.state] as const));
  const toConfirm: bigint[] = [];
  for (const orderId of orderIds) {
    const state = states.get(orderId);
    if ((state === 'draft' || state === 'sent') && !toConfirm.includes(orderId)) {
      toConfirm.push(orderId);
    }
  }
  return toConfirm;
}
