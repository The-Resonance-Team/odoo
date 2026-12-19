// Pure ports of the pos.session decisions of Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/pos_session.py
//   _compute_closing_difference        :143-145
//   delete_opening_control_session     :306-317
//   _compute_is_in_company_currency    :345-348
//   _compute_total_payments_amount     :350-354
//   get_order_count_by_preset          :425-437
//   get_cash_in_out_list               :554-574
//   _check_if_no_draft_orders          :759-768
//   _get_closed_orders                 :831-832
//   _handle_cash_statement_entries     :909-951 (the balance difference)
//   _get_invoiced_and_non_invoiced_orders :1148-1155
//   _check_invoiced_orders_are_posted  :1156-1164

import type { CheckResult, OpaqueId } from './common';

export interface ClosingDifferenceInput {
  readonly closingBalance: number;
  readonly openingBalance: number;
}

/** _compute_closing_difference: the counted closing balance minus the opening one. */
export function computeClosingDifference(input: ClosingDifferenceInput): number {
  return input.closingBalance - input.openingBalance;
}

export interface DeleteSessionInput {
  readonly state: string;
  readonly orderCount: number;
}

/** delete_opening_control_session: only an empty opening-control session can be deleted. */
export function checkDeleteSession(
  input: DeleteSessionInput,
): CheckResult<'not-opening-control' | 'has-orders'> {
  if (input.state !== 'opening_control') return { ok: false, reason: 'not-opening-control' };
  if (input.orderCount > 0) return { ok: false, reason: 'has-orders' };
  return { ok: true };
}

export interface OrderStateRef {
  readonly state: string;
}

/** _get_closed_orders: orders that are neither draft nor cancelled. */
export function getClosedOrders<T extends OrderStateRef>(orders: readonly T[]): T[] {
  return orders.filter((order) => order.state !== 'draft' && order.state !== 'cancel');
}

export interface DraftOrderCheck<T extends OrderStateRef> {
  readonly ok: boolean;
  readonly draftOrders: readonly T[];
}

/** _check_if_no_draft_orders: a session with draft orders cannot be validated. */
export function checkNoDraftOrders<T extends OrderStateRef>(
  orders: readonly T[],
): DraftOrderCheck<T> {
  const draftOrders = orders.filter((order) => order.state === 'draft');
  return { ok: draftOrders.length === 0, draftOrders };
}

export interface InvoicedOrderRef {
  readonly isSinglyInvoiced: boolean;
  readonly isGloballyInvoiced: boolean;
}

export interface InvoicedSplit<T extends InvoicedOrderRef> {
  readonly nonInvoicedOrders: T[];
  readonly invoicedOrders: T[];
}

/** _get_invoiced_and_non_invoiced_orders: the paid orders split by invoicing. */
export function splitInvoicedOrders<T extends InvoicedOrderRef>(
  orders: readonly T[],
): InvoicedSplit<T> {
  const invoicedOrders = orders.filter(
    (order) => order.isSinglyInvoiced || order.isGloballyInvoiced,
  );
  const invoicedSet = new Set(invoicedOrders);
  return {
    nonInvoicedOrders: orders.filter((order) => !invoicedSet.has(order)),
    invoicedOrders,
  };
}

export interface MoveStateRef {
  readonly name: string;
  readonly state: string;
}

export interface PostedOrdersCheck {
  readonly ok: boolean;
  readonly unpostedMoves: readonly MoveStateRef[];
}

/** _check_invoiced_orders_are_posted: the closing needs every invoice posted. */
export function checkInvoicedOrdersPosted(moves: readonly MoveStateRef[]): PostedOrdersCheck {
  const unpostedMoves = moves.filter((move) => move.state !== 'posted');
  return { ok: unpostedMoves.length === 0, unpostedMoves };
}

export interface CompanyCurrencyInput {
  readonly currencyId: OpaqueId;
  readonly companyCurrencyId: OpaqueId;
}

/** _compute_is_in_company_currency: same currency record, compared by id. */
export function computeIsInCompanyCurrency(input: CompanyCurrencyInput): boolean {
  return input.currencyId === input.companyCurrencyId;
}

export interface CapturedPayment {
  readonly amount: number;
  readonly orderState: string;
}

/**
 * _compute_total_payments_amount with its domain: payments of orders that are
 * paid, invoiced or done.
 */
export function sumCapturedPayments(payments: readonly CapturedPayment[]): number {
  return payments
    .filter((payment) => ['paid', 'invoiced', 'done'].includes(payment.orderState))
    .reduce((sum, payment) => sum + payment.amount, 0);
}

export interface CashMove {
  readonly id: OpaqueId;
  readonly amount: number;
  readonly paymentRef?: string | null;
  readonly createDate: string;
  readonly cashierName: string;
}

export interface CashInOutEntry {
  readonly name: string;
  readonly amount: number;
  readonly id: OpaqueId;
  readonly date: string;
  readonly cashierName: string;
}

/**
 * get_cash_in_out_list: the cash moves in creation order, numbered per
 * direction and named by their payment reference when they have one.
 */
export function getCashInOutList(cashMoves: readonly CashMove[]): CashInOutEntry[] {
  let cashInCount = 0;
  let cashOutCount = 0;
  const entries: CashInOutEntry[] = [];
  for (const move of [...cashMoves].sort((a, b) => a.createDate.localeCompare(b.createDate))) {
    let name: string;
    if (move.amount > 0) {
      cashInCount += 1;
      name = `Cash in ${cashInCount}`;
    } else {
      cashOutCount += 1;
      name = `Cash out ${cashOutCount}`;
    }
    entries.push({
      name: move.paymentRef || name,
      amount: move.amount,
      id: move.id,
      date: move.createDate,
      cashierName: move.cashierName,
    });
  }
  return entries;
}

export interface PresetOrder {
  readonly state: string;
  readonly presetId: OpaqueId | null;
  readonly presetName?: string | null;
  readonly presetTime: string | Date | null;
}

export interface PresetCount {
  readonly id: OpaqueId;
  readonly name: string | null | undefined;
  readonly count: number;
}

/**
 * get_order_count_by_preset: the non-cancelled orders with a preset and a
 * future pickup time, grouped by preset in first seen order.
 */
export function getOrderCountByPreset(orders: readonly PresetOrder[], now: Date): PresetCount[] {
  const counts = new Map<OpaqueId, PresetCount>();
  for (const order of orders) {
    if (
      order.state === 'cancel' ||
      order.presetId === null ||
      !order.presetTime ||
      new Date(order.presetTime).getTime() <= now.getTime()
    ) {
      continue;
    }
    const existing = counts.get(order.presetId);
    if (existing) {
      counts.set(order.presetId, { ...existing, count: existing.count + 1 });
    } else {
      counts.set(order.presetId, { id: order.presetId, name: order.presetName, count: 1 });
    }
  }
  return [...counts.values()];
}

export interface CashStatementDifferenceInput {
  /** The amount counted by the cashier. */
  readonly counted: number;
  readonly hasStatement: boolean;
  /** `config._get_opening_balance()` when the statement is created now. */
  readonly openingBalance?: number;
  /** `bank_statement.balance_end` when the statement already exists. */
  readonly balanceEnd?: number;
}

/** The difference a cash statement entry corrects at opening or closing. */
export function computeCashStatementDifference(input: CashStatementDifferenceInput): number {
  const reference = input.hasStatement ? (input.balanceEnd ?? 0) : (input.openingBalance ?? 0);
  return input.counted - reference;
}
