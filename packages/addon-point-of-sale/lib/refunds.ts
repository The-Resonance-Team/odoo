// Pure ports of the pos.order / pos.order.line refund preparation of Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/pos_order_line.py
//   _prepare_refund_data :102-119
// and odoo-old/addons/point_of_sale/models/pos_order.py
//   _get_refunded_orders   :1031-1033
//   _prepare_refund_values :1041-1053
//   _refund                :1076-1104 (the line selection and combo mapping)
//
// The copies, the ORM writes and the synchronisation notification are the
// caller's; this module returns the values and the plan.

import type { OpaqueId } from './common';

export interface RefundDataInput {
  readonly id: OpaqueId;
  readonly name: string;
  readonly qty: number;
  /** `line.refunded_qty`, the negated quantity already refunded. */
  readonly refundedQty: number;
}

export interface RefundData {
  readonly name: string;
  readonly qty: number;
  readonly orderId: OpaqueId;
  readonly isTotalCostComputed: false;
  readonly refundedOrderlineId: OpaqueId;
}

/**
 * _prepare_refund_data: the values of the refund copy of a line: the name with
 * a REFUND marker and the remaining quantity, negative. The order id is the
 * pre-created refund order. Odoo translates the name; English is used here.
 */
export function prepareRefundData(line: RefundDataInput, refundOrderId: OpaqueId): RefundData {
  return {
    name: `${line.name} REFUND`,
    qty: -(line.qty - line.refundedQty),
    orderId: refundOrderId,
    isTotalCostComputed: false,
    refundedOrderlineId: line.id,
  };
}

export interface RefundOrderValuesInput {
  readonly orderName: string;
  readonly sessionId: OpaqueId;
  readonly posReference: string;
}

export interface RefundOrderValues {
  readonly name: string;
  readonly sessionId: OpaqueId;
  readonly posReference: string;
  readonly lines: false;
  readonly amountPaid: 0;
  readonly isTotalCostComputed: false;
  readonly isRefund: true;
}

/**
 * _prepare_refund_values: the values of the refund order copy. The date is
 * the caller's (the clock is not read here) and `lines` is cleared so the
 * refund lines are created from the plan below.
 */
export function prepareRefundValues(input: RefundOrderValuesInput): RefundOrderValues {
  return {
    name: `${input.orderName} REFUND`,
    sessionId: input.sessionId,
    posReference: input.posReference,
    lines: false,
    amountPaid: 0,
    isTotalCostComputed: false,
    isRefund: true,
  };
}

export interface RefundLineCommand {
  /** Odoo's Command code: 0 create, 1 update, 2 delete, 4 link, ... */
  readonly command: number;
  readonly refundedOrderlineId?: OpaqueId | null;
  readonly orderId?: OpaqueId | null;
}

/**
 * _get_refunded_orders: the distinct orders of the refunded lines carried by
 * create or update commands.
 */
export function getRefundedOrderIds(commands: readonly RefundLineCommand[]): OpaqueId[] {
  const orderIds = new Set<OpaqueId>();
  for (const command of commands) {
    if (
      (command.command === 0 || command.command === 1) &&
      command.refundedOrderlineId !== null &&
      command.refundedOrderlineId !== undefined &&
      command.orderId !== null &&
      command.orderId !== undefined
    ) {
      orderIds.add(command.orderId);
    }
  }
  return [...orderIds];
}

export interface RefundableLine {
  readonly id: OpaqueId;
  readonly qty: number;
  readonly refundedQty: number;
  readonly comboParentId: OpaqueId | null;
}

export interface RefundLineLink {
  /** The original line. */
  readonly lineId: OpaqueId;
  /** The refund copy of that line. */
  readonly refundLineId: OpaqueId;
  /** The refund copy of its combo parent, null when it has none or it is not refunded. */
  readonly refundComboParentId: OpaqueId | null;
}

export interface RefundLinePlan {
  readonly links: readonly RefundLineLink[];
  readonly skippedLineIds: readonly OpaqueId[];
}

/**
 * The line loop of _refund: a line with an outstanding quantity is refunded,
 * then every refund line whose combo parent was also refunded is re-linked to
 * the parent's refund copy. The ids of the copies are supplied by the caller.
 */
export function planRefundLines(
  lines: readonly RefundableLine[],
  refundLineIdByLineId: ReadonlyMap<OpaqueId, OpaqueId>,
): RefundLinePlan {
  const links: RefundLineLink[] = [];
  const skippedLineIds: OpaqueId[] = [];
  for (const line of lines) {
    const refundLineId = refundLineIdByLineId.get(line.id);
    if (line.refundedQty >= line.qty || refundLineId === undefined) {
      skippedLineIds.push(line.id);
      continue;
    }
    links.push({
      lineId: line.id,
      refundLineId,
      refundComboParentId:
        line.comboParentId === null ? null : (refundLineIdByLineId.get(line.comboParentId) ?? null),
    });
  }
  return { links, skippedLineIds };
}
