// Pure ports of pos_event pos.order extensions.
// Source: odoo-old/addons/pos_event/models/pos_order.py (pinned
// 67611077d3ee)
//   _compute_attendee_count  :10-13
//   action_view_attendee_list:15-18
//   action_pos_order_paid    :35-40
//   send_paid_order_mail     :42-45
//   _process_order           :47-65
//   print_event_tickets/badges:67-71
// Searches, writes, report actions and mail sends stay in the caller.

import type { RegistrationStateValue } from './types';

export interface AttendeeCountOrder {
  readonly lines: readonly { readonly eventRegistrationIds: readonly unknown[] }[];
}

/** `_compute_attendee_count` (:10-13): registrations across the order lines. */
export function computeAttendeeCount(order: AttendeeCountOrder): number {
  return order.lines.reduce((count, line) => count + line.eventRegistrationIds.length, 0);
}

export interface PaidOrderRegistration {
  readonly id: number;
  readonly email: string | null;
}

export interface PaidOrderLine {
  readonly eventTicketId: number | null;
  readonly registrations: readonly PaidOrderRegistration[];
}

export interface PaidOrder {
  readonly state: string;
  readonly lines: readonly PaidOrderLine[];
}

/**
 * `action_pos_order_paid` + `send_paid_order_mail` (:35-45): keeps paid,
 * done or invoiced orders, their lines with an event ticket, and the
 * registrations that have an email; returns them in traversal order for
 * `action_send_badge_email`.
 */
export function planPaidOrderBadgeEmails(orders: readonly PaidOrder[]): PaidOrderRegistration[] {
  const result: PaidOrderRegistration[] = [];
  for (const order of orders) {
    if (!['paid', 'done', 'invoiced'].includes(order.state)) {
      continue;
    }
    for (const line of order.lines) {
      if (!line.eventTicketId) {
        continue;
      }
      for (const registration of line.registrations) {
        if (registration.email) {
          result.push(registration);
        }
      }
    }
  }
  return result;
}

export type OrderLineCommand = readonly [
  command: number,
  id?: number | false,
  values?: Readonly<Record<string, unknown>>,
];

export interface RefundedOrderLineInfo {
  /** `refund_orderline_ids.mapped('qty')`. */
  readonly refundOrderlineQtys: readonly number[];
  readonly registrations: readonly {
    readonly id: number;
    readonly state: RegistrationStateValue;
  }[];
}

export interface PlanRefundCancellationsInput {
  /** The `order['lines']` command list received by `_process_order`. */
  readonly orderLines: readonly OrderLineCommand[];
  readonly refundedOrderLines: ReadonlyMap<number, RefundedOrderLineInfo>;
}

/**
 * `_process_order` (:47-65): collects the refunded order lines from create
 * (0) and update (1) commands, then for each with registrations cancels the
 * first `int(abs(sum(refund qty)) - already cancelled)` non-cancelled
 * registration ids, in line/registration order.
 */
export function planRefundEventCancellations(input: PlanRefundCancellationsInput): number[] {
  const refundedLineIds = input.orderLines
    .filter((line) => (line[0] === 0 || line[0] === 1) && line[2]?.refunded_orderline_id)
    .map((line) => line[2]?.refunded_orderline_id as number);
  const toCancel: number[] = [];
  for (const lineId of refundedLineIds) {
    const line = input.refundedOrderLines.get(lineId);
    if (!line || line.registrations.length === 0) {
      continue;
    }
    const refundQty = Math.abs(line.refundOrderlineQtys.reduce((sum, qty) => sum + qty, 0));
    const alreadyCancelledQty = line.registrations.filter(
      (registration) => registration.state === 'cancel',
    ).length;
    const toCancelQty = refundQty - alreadyCancelledQty;
    if (toCancelQty > 0) {
      const pending = line.registrations.filter((registration) => registration.state !== 'cancel');
      toCancel.push(
        ...pending.slice(0, Math.trunc(toCancelQty)).map((registration) => registration.id),
      );
    }
  }
  return toCancel;
}

export interface PrintableOrderLine {
  readonly eventRegistrationIds: readonly number[];
}

/** `self.lines.event_registration_ids` used by both print methods (:67-71). */
export function collectOrderEventRegistrationIds(lines: readonly PrintableOrderLine[]): number[] {
  return lines.flatMap((line) => [...line.eventRegistrationIds]);
}
