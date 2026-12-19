// Pure ports of event_sale's event.registration extensions.
// Source: odoo-old/addons/event_sale/models/event_registration.py (pinned
// 67611077d3ee):
//   _has_order                            :22-23
//   _compute_registration_status          :26-47
//   action_view_sale_order                :73-77
//   _synchronize_so_line_values           :116-127
//   _get_registration_summary             :156-163
//   _get_event_registration_ids_from_order :165-169
// and the base compute it calls, odoo-old/addons/event_product/models/
// event_registration.py:7-23. The UTM computes (:49-71), create/write
// (:79-114) and the activity/mail notification (:129-154) are out of scope:
// they wire ORM writes, mail and activities.

import { isCurrencyZero } from '@odoo/pkg-currency';

import type { RegistrationState } from '@odoo/addon-event';

/** `event.registration.sale_status` (event_product/models/event_registration.py:7-11). */
export type RegistrationSaleStatus = 'to_pay' | 'sold' | 'free';

/** The registration values `_compute_registration_status` reads and writes. */
export interface RegistrationStatusRecord {
  readonly id: bigint;
  readonly saleOrderId: bigint | null;
  readonly state: RegistrationState | null;
  readonly saleStatus: RegistrationSaleStatus | null;
}

/** The sale order values the compute depends on. */
export interface SaleOrderStatusRecord {
  readonly id: bigint;
  readonly state: string;
  readonly amountTotal: number;
  /** sale_order.currency_id.rounding. */
  readonly currencyRounding: number;
}

export interface RegistrationStatusValues {
  readonly state: RegistrationState;
  readonly saleStatus: RegistrationSaleStatus;
}

/**
 * `_has_order` (:22-23): the base answer (false in event_product) or any
 * linked sale order. A recordset is one value here, so any non-null id is a
 * linked order.
 */
export function hasOrder(baseHasOrder: boolean, saleOrderIds: readonly (bigint | null)[]): boolean {
  return baseHasOrder || saleOrderIds.some((id) => id !== null);
}

/**
 * `_compute_registration_status` (:26-47) on top of event_product's base
 * compute (event_registration.py:18-23): per sale order, cancelled orders
 * cancel their registrations; a zero total frees them; otherwise confirmed
 * orders sell them and the rest are to pay, with states open/draft. Missing
 * values then default to free/open. The currency's `float_is_zero` is the
 * currency package's `isCurrencyZero`. The ORM grouping, the writes and
 * their triggers stay in the caller.
 */
export function computeRegistrationStatus(
  registrations: readonly RegistrationStatusRecord[],
  saleOrders: readonly SaleOrderStatusRecord[],
): Map<bigint, RegistrationStatusValues> {
  const status = new Map<
    bigint,
    { state: RegistrationState | null; saleStatus: RegistrationSaleStatus | null }
  >(registrations.map((reg) => [reg.id, { state: reg.state, saleStatus: reg.saleStatus }]));
  const orders = new Map(saleOrders.map((order) => [order.id, order]));
  const groups = new Map<bigint, RegistrationStatusRecord[]>();
  for (const reg of registrations) {
    if (reg.saleOrderId === null) continue;
    const group = groups.get(reg.saleOrderId);
    if (group) group.push(reg);
    else groups.set(reg.saleOrderId, [reg]);
  }
  for (const [saleOrderId, group] of groups) {
    const order = orders.get(saleOrderId);
    if (!order) throw new Error(`registration status for unknown sale order ${saleOrderId}`);
    if (order.state === 'cancel') {
      for (const reg of group) status.get(reg.id)!.state = 'cancel';
    }
    // cancelled_so_registrations | registrations.filtered(state == 'cancel'),
    // read after the write above.
    const cancelled = new Set(
      group.filter((reg) => status.get(reg.id)!.state === 'cancel').map((reg) => reg.id),
    );
    if (isCurrencyZero(order.amountTotal, order.currencyRounding)) {
      for (const reg of group) status.get(reg.id)!.saleStatus = 'free';
      for (const reg of group) {
        const values = status.get(reg.id)!;
        if (!values.state || values.state === 'draft') values.state = 'open';
      }
    } else {
      const sold = group.filter((reg) => order.state === 'sale' && !cancelled.has(reg.id));
      const soldIds = new Set(sold.map((reg) => reg.id));
      for (const reg of sold) status.get(reg.id)!.saleStatus = 'sold';
      for (const reg of group) {
        if (!soldIds.has(reg.id)) status.get(reg.id)!.saleStatus = 'to_pay';
      }
      for (const reg of sold) {
        const values = status.get(reg.id)!;
        if (!values.state || values.state === 'draft' || values.state === 'cancel') {
          values.state = 'open';
        }
      }
      for (const reg of group) {
        if (!soldIds.has(reg.id) && !cancelled.has(reg.id)) status.get(reg.id)!.state = 'draft';
      }
    }
  }
  // super()._compute_registration_status(): defaults only when no registration
  // of the recordset has an order.
  if (
    !hasOrder(
      false,
      registrations.map((reg) => reg.saleOrderId),
    )
  ) {
    for (const reg of registrations) {
      const values = status.get(reg.id)!;
      if (!values.saleStatus) values.saleStatus = 'free';
      if (!values.state) values.state = 'open';
    }
  }
  // The final default loop (:42-47) fills whatever the steps above left empty.
  for (const reg of registrations) {
    const values = status.get(reg.id)!;
    if (!values.saleStatus) values.saleStatus = 'free';
    if (!values.state) values.state = 'open';
  }
  return status as Map<bigint, RegistrationStatusValues>;
}

/** `action_view_sale_order` (:73-77): the orders action opened on this order. */
export function buildSaleOrderAction(
  baseAction: Readonly<Record<string, unknown>>,
  saleOrderId: bigint,
): Record<string, unknown> {
  return { ...baseAction, views: [[false, 'form']], res_id: saleOrderId };
}

export interface SaleOrderLineLink {
  readonly id: bigint;
  readonly eventId: bigint | null;
  readonly eventSlotId: bigint | null;
  readonly eventTicketId: bigint | null;
  readonly orderId: bigint;
  readonly orderPartnerId: bigint | null;
}

export interface CurrentUser {
  readonly isPublic: boolean;
  readonly partnerId: bigint | null;
}

export interface RegistrationSaleLineValues {
  readonly partnerId: bigint | null;
  readonly eventId: bigint | null;
  readonly eventSlotId: bigint | null;
  readonly eventTicketId: bigint | null;
  readonly saleOrderId: bigint;
  readonly saleOrderLineId: bigint;
}

/**
 * `_synchronize_so_line_values` (:116-127): the registration values copied
 * from its sale order line, or nothing without one. A public user keeps an
 * empty partner so the portal workflow still resolves it, unless they are
 * already the order's partner.
 */
export function synchronizeSoLineValues(
  soLine: SaleOrderLineLink | null,
  user: CurrentUser,
): Partial<RegistrationSaleLineValues> {
  if (!soLine) return {};
  const keepPublicPartner = user.isPublic && user.partnerId === soLine.orderPartnerId;
  return {
    partnerId: keepPublicPartner ? null : soLine.orderPartnerId,
    eventId: soLine.eventId,
    eventSlotId: soLine.eventSlotId,
    eventTicketId: soLine.eventTicketId,
    saleOrderId: soLine.orderId,
    saleOrderLineId: soLine.id,
  };
}

export interface RegistrationSummaryValues {
  readonly saleStatus: RegistrationSaleStatus | null;
  readonly saleStatusLabels: Readonly<Record<RegistrationSaleStatus, string>>;
}

/**
 * `_get_registration_summary` (:156-163): adds the sale status, its selection
 * label (False when unset) and the to-pay flag to the base summary. The base
 * summary itself is built by the caller.
 */
export function computeRegistrationSummary<T extends object>(
  base: T,
  values: RegistrationSummaryValues,
): T & {
  sale_status: RegistrationSaleStatus | null;
  sale_status_value: string | null;
  has_to_pay: boolean;
} {
  return {
    ...base,
    sale_status: values.saleStatus,
    sale_status_value: values.saleStatus ? values.saleStatusLabels[values.saleStatus] : null,
    has_to_pay: values.saleStatus === 'to_pay',
  };
}

export interface OrderLineRegistrationIds {
  readonly eventId: bigint | null;
  readonly registrationIds: readonly bigint[];
}

/**
 * `_get_event_registration_ids_from_order` (:165-169): the registrations of
 * the order lines for this event.
 */
export function getEventRegistrationIdsFromOrder(
  orderLines: readonly OrderLineRegistrationIds[],
  eventId: bigint,
): bigint[] {
  return orderLines
    .filter((line) => line.eventId === eventId)
    .flatMap((line) => line.registrationIds);
}
