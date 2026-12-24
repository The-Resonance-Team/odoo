// Pure order-sync, pending-delta, error-outcome, cart-total and availability helpers.
// Sources: self_order_service.js:968-1157,1253-1273; cart_page.js:155-173.

import type { CartLineFacts } from './storefront-flow';

/** `_computePendingDeltas` (self_order_service.js:968-978). */
export function computePendingDeltas(
  lines: readonly (CartLineFacts & { readonly isSynced?: boolean })[],
  lineChanges: Readonly<Record<string, { readonly qty?: number }>>,
): Map<string, number> {
  const pending = new Map<string, number>();
  for (const line of lines) {
    if (!line.isSynced) continue;
    const baseline = lineChanges[line.uuid]?.qty;
    if (baseline === undefined) continue;
    const delta = line.qty - baseline;
    if (delta) pending.set(line.uuid, delta);
  }
  return pending;
}

/** `_reapplyPendingDeltas` (self_order_service.js:980-1003). */
export function planReapplyPendingDeltas(input: {
  readonly openOrderUuid: string;
  readonly lines: readonly (CartLineFacts & { readonly orderUuid?: string })[];
  readonly pendingDeltas: ReadonlyMap<string, number>;
}): {
  readonly updates: readonly { readonly uuid: string; readonly qty: number }[];
  readonly removals: readonly string[];
  readonly baselines: Readonly<Record<string, number>>;
} {
  const updates: { uuid: string; qty: number }[] = [];
  const removals: string[] = [];
  const baselines: Record<string, number> = {};
  for (const line of input.lines) {
    const delta = input.pendingDeltas.get(line.uuid);
    if (delta === undefined) continue;
    if (line.orderUuid && line.orderUuid !== input.openOrderUuid) continue;
    const refreshedQty = line.qty;
    const newQty = refreshedQty + delta;
    if (newQty <= 0) removals.push(line.uuid);
    else {
      updates.push({ uuid: line.uuid, qty: newQty });
      baselines[line.uuid] = refreshedQty;
    }
  }
  return { updates, removals, baselines };
}

/** `_syncedOrderSnapshot` (self_order_service.js:1005-1015). */
export function syncedOrderSnapshot(input: {
  readonly state: string;
  readonly generalCustomerNote?: string | false | null;
  readonly lines: readonly {
    readonly isSynced?: boolean;
    readonly id?: number | string;
    readonly productId: number | string;
    readonly qty: number;
    readonly priceUnit: number;
  }[];
}): string {
  return JSON.stringify([
    input.state,
    input.generalCustomerNote ?? false,
    input.lines
      .filter((line) => line.isSynced)
      .map((line) => [line.id, line.productId, line.qty, line.priceUnit])
      .sort((a, b) => Number(a[0]) - Number(b[0])),
  ]);
}

/** `handleErrorNotification` outcome (self_order_service.js:1053-1092). */
export function handleErrorNotificationOutcome(error: {
  readonly kind: 'rpc' | 'connection' | 'string' | 'unknown';
  readonly rpcName?: string;
  readonly rpcMessage?: string;
  readonly stringMessage?: string;
}):
  | { readonly kind: 'connection_popup' }
  | {
      readonly kind: 'notification';
      readonly message: string;
      readonly type: 'danger';
      readonly cleanOrders: boolean;
    } {
  if (error.kind === 'connection') return { kind: 'connection_popup' };
  let message = 'An error has occurred';
  let cleanOrders = false;
  if (error.kind === 'rpc') {
    if (error.rpcName === 'werkzeug.exceptions.Unauthorized') {
      message = "You're not authorized to perform this action";
      cleanOrders = true;
    } else if (error.rpcName === 'werkzeug.exceptions.NotFound') {
      message = 'Orders not found on server';
      cleanOrders = true;
    } else if (error.rpcName === 'odoo.exceptions.UserError' && error.rpcMessage) {
      message = error.rpcMessage;
    }
  } else if (error.kind === 'string') {
    message = error.stringMessage ?? message;
  }
  return { kind: 'notification', message, type: 'danger', cleanOrders };
}

/** `calculateOrderLineTotals` (self_order_service.js:1253-1273). */
export function calculateOrderLineTotals(input: {
  readonly changes: Readonly<Record<string, { readonly qty?: number }>>;
  readonly lines: Readonly<Record<string, CartLineFacts>>;
  readonly getPriceDetails: (
    line: CartLineFacts,
    qty: number,
  ) => {
    readonly total_included: number;
    readonly total_excluded: number;
    readonly taxes_data: readonly { readonly tax_amount: number }[];
  };
}): {
  readonly priceWithTax: number;
  readonly priceWithoutTax: number;
  readonly count: number;
  readonly tax: number;
} {
  const totals = { priceWithTax: 0, priceWithoutTax: 0, count: 0, tax: 0 };
  for (const [uuid, change] of Object.entries(input.changes)) {
    const line = input.lines[uuid];
    if (!line) continue;
    const qty = change.qty;
    if (!qty || qty <= 0) continue;
    if (line.isTipLine) continue;
    if (!line.hasComboParent) totals.count += qty;
    const prices = input.getPriceDetails(line, qty);
    totals.priceWithTax += prices.total_included;
    totals.priceWithoutTax += prices.total_excluded;
    totals.tax += prices.taxes_data.reduce((sum, tax) => sum + tax.tax_amount, 0);
  }
  return totals;
}

/** `verifyCart` line availability decision (self_order_service.js:1098-1157). */
export function checkCartLineAvailability(input: {
  readonly line: CartLineFacts;
  readonly deliveryProductId?: number | null;
  readonly isCategoryAvailable: (categoryId: number) => boolean;
}): {
  readonly skip: boolean;
  readonly available: boolean;
  readonly unavailableProductName?: string;
} {
  const line = input.line;
  if (line.comboParentUuid) return { skip: true, available: true };
  if (input.deliveryProductId && line.productId === input.deliveryProductId) {
    return { skip: true, available: true };
  }
  const wrongChild = (line.comboLineIds ?? []).find((child) => !child.selfOrderAvailable);
  const lineAvailable = Boolean(line.selfOrderAvailable && line.categoryAvailable !== false);
  if (wrongChild || !lineAvailable) {
    return {
      skip: false,
      available: false,
      unavailableProductName: !lineAvailable ? line.productName : wrongChild?.productName,
    };
  }
  return { skip: false, available: true };
}

/** Cart totalPriceAndTax tip merge (cart_page.js:155-173). */
export function computeCartTotalPriceAndTax(input: {
  readonly checkout: boolean;
  readonly amountTaxes: number;
  readonly priceIncl: number;
  readonly orderLineNotSend: {
    readonly priceWithTax: number;
    readonly tax: number;
    readonly count: number;
  };
  readonly orderLineSent: {
    readonly priceWithTax: number;
    readonly tax: number;
    readonly count: number;
  };
  readonly tipPrice?: {
    readonly total_included: number;
    readonly taxes_data: readonly { readonly tax_amount: number }[];
  } | null;
}): { readonly priceWithTax: number; readonly tax: number } {
  const { priceWithTax, tax, count } = input.checkout
    ? input.orderLineNotSend
    : input.orderLineSent;
  return {
    priceWithTax:
      count > 0 ? priceWithTax + (input.tipPrice?.total_included ?? 0) : input.priceIncl,
    tax:
      count > 0
        ? tax + (input.tipPrice?.taxes_data.reduce((sum, entry) => sum + entry.tax_amount, 0) ?? 0)
        : input.amountTaxes,
  };
}

/** \`applyPendingComboConversion\` (self_order_service.js:1188-1208). */
export function planPendingComboConversion(input: {
  readonly concernedLinesQty: Readonly<Record<string, number>>;
  readonly lines: Readonly<Record<string, { readonly qty: number }>>;
}): {
  readonly updates: readonly { readonly uuid: string; readonly qty: number }[];
  readonly removals: readonly string[];
} {
  const updates: { uuid: string; qty: number }[] = [];
  const removals: string[] = [];
  for (const [uuid, qty] of Object.entries(input.concernedLinesQty)) {
    const line = input.lines[uuid];
    if (!line) continue;
    const newQty = line.qty - qty;
    if (newQty > 0) updates.push({ uuid, qty: newQty });
    else removals.push(uuid);
  }
  return { updates, removals };
}

/** \`resetTip\` sync decision (self_order_service.js:393-405). */
export function planResetTip(input: {
  readonly hasTipLine: boolean;
  readonly isSynced: boolean;
}): 'none' | 'zero_unit_price' | 'delete_line' {
  if (!input.hasTipLine) return 'none';
  return input.isSynced ? 'zero_unit_price' : 'delete_line';
}

/** \`getPendingPaymentLine\` (self_order_service.js:1246-1251). */
export function matchesPendingPaymentProvider(
  currentPaymentLineMethodProvider: string | false | null | undefined,
  provider: string,
): boolean {
  return currentPaymentLineMethodProvider === provider;
}

/** \`removeOrdersByAccessTokens\` selection (self_order_service.js:746-751). */
export function selectOrdersToRemoveByAccessTokens<
  T extends { readonly accessToken?: string | null },
>(orders: readonly T[], tokens: readonly string[]): T[] {
  return orders.filter((order) => tokens.includes(order.accessToken || ''));
}
