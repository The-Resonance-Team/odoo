import type { DomainExpr, OpaqueId } from './common';

export type PosOrderState = 'draft' | 'paid' | 'done' | 'invoiced' | 'cancel' | string;

export interface SelfOrderOrderConfig {
  selfOrderOnlinePaymentMethodId: OpaqueId | false | null;
}

export interface SelfOrderOrder {
  id: OpaqueId;
  state: PosOrderState;
  config: SelfOrderOrderConfig;
}

/** Odoo `pos.order._compute_use_self_order_online_payment`. */
export function computeUseSelfOrderOnlinePayment(config: SelfOrderOrderConfig): boolean {
  return !!config.selfOrderOnlinePaymentMethodId;
}

export interface CreateUseSelfOrderOnlinePaymentInput {
  /** Raw value from vals, or `undefined` when missing. */
  useSelfOrderOnlinePayment: boolean | undefined;
  config: SelfOrderOrderConfig;
}

/**
 * Odoo `pos.order.create`: when the flag is missing or truthy, force it to the
 * config's self-order online payment availability. An explicit false is kept.
 */
export function resolveCreateUseSelfOrderOnlinePayment(
  input: CreateUseSelfOrderOnlinePaymentInput,
): boolean {
  if (input.useSelfOrderOnlinePayment === undefined || input.useSelfOrderOnlinePayment) {
    return computeUseSelfOrderOnlinePayment(input.config);
  }
  return false;
}

export interface WriteUseSelfOrderOnlinePaymentPlan {
  canChangeIds: OpaqueId[];
  cannotChangeIds: OpaqueId[];
}

/**
 * Odoo `pos.order.write` guard for `use_self_order_online_payment`.
 * Only draft orders may change; enabling also requires the config method.
 * Non-eligible orders keep the field unchanged but may receive other vals.
 */
export function planWriteUseSelfOrderOnlinePayment(
  orders: readonly SelfOrderOrder[],
  requestedValue: boolean,
): WriteUseSelfOrderOnlinePaymentPlan {
  const canChangeIds: OpaqueId[] = [];
  const cannotChangeIds: OpaqueId[] = [];
  for (const order of orders) {
    const eligible =
      order.state === 'draft' && (!requestedValue || !!order.config.selfOrderOnlinePaymentMethodId);
    if (eligible) {
      canChangeIds.push(order.id);
    } else {
      cannotChangeIds.push(order.id);
    }
  }
  return { canChangeIds, cannotChangeIds };
}

export interface SelectOnlinePaymentMethodInput {
  useSelfOrderOnlinePayment: boolean;
  selfOrderOnlinePaymentMethodId: OpaqueId | false | null;
  fallbackOnlinePaymentMethodId: OpaqueId | false | null;
}

/**
 * Odoo `pos.order._compute_online_payment_method_id`: the self-order flow uses
 * the config's self-order method (or null/false when missing) instead of the
 * regular POS online payment method.
 */
export function selectOnlinePaymentMethod(
  input: SelectOnlinePaymentMethodInput,
): OpaqueId | false | null {
  if (input.useSelfOrderOnlinePayment) {
    return input.selfOrderOnlinePaymentMethodId ?? false;
  }
  return input.fallbackOnlinePaymentMethodId;
}

export interface NextOnlinePaymentAmountInput {
  paidOrder: boolean;
  deleted: boolean;
  /** The next amount argument; booleans are the "not a frontend amount" sentinel in Odoo. */
  nextOnlinePaymentAmount: number | boolean;
  isZeroWithCurrencyRounding: boolean;
  configHasSelfOrderOnlinePaymentMethod: boolean;
}

/**
 * Odoo `pos.order.get_and_set_online_payments_data`: when the frontend cancels
 * its online payment (amount 0) and self-order online payment is configured,
 * switch the order back to the self-order online payment flow.
 */
export function shouldMarkSelfOrderOnlinePaymentOnZeroNextAmount(
  input: NextOnlinePaymentAmountInput,
): boolean {
  if (input.paidOrder || input.deleted || typeof input.nextOnlinePaymentAmount === 'boolean') {
    return false;
  }
  return input.isZeroWithCurrencyRounding && input.configHasSelfOrderOnlinePaymentMethod;
}

export type OnlinePaymentStatus = 'progress' | 'success' | 'fail';

export interface OnlinePaymentNotification {
  status: OnlinePaymentStatus;
  orderId: OpaqueId;
}

export interface OnlinePaymentStatusPlan {
  shouldSendOrder: boolean;
  notification: OnlinePaymentNotification;
}

/**
 * Odoo `pos.order._send_notification_online_payment_status`: success sends the
 * order before notifying the POS config bus channel.
 */
export function planOnlinePaymentStatus(
  status: OnlinePaymentStatus,
  orderId: OpaqueId,
): OnlinePaymentStatusPlan {
  return {
    shouldSendOrder: status === 'success',
    notification: { status, orderId },
  };
}

export const SELF_ORDER_ORDER_LOAD_FIELDS = [
  'online_payment_method_id',
  'next_online_payment_amount',
] as const;

export interface CheckPosOrderResult {
  useSelfOrderOnlinePayment: boolean | undefined;
}

/**
 * Odoo `pos.order._check_pos_order` extension: propagate the self-order
 * online payment flag from the incoming order payload.
 */
export function extractCheckPosOrderSelfOrderPayment(
  orderPayload: { use_self_order_online_payment?: boolean } | null | undefined,
): CheckPosOrderResult {
  return { useSelfOrderOnlinePayment: orderPayload?.use_self_order_online_payment };
}
