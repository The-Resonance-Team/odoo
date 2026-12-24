// Pure port of the lunch.supplier order helpers: _get_current_orders and the
// email summary of _send_auto_email (addons/lunch/models/lunch_supplier.py,
// pinned 67611077d3ee). Searches, mail sending and order state writes are the
// caller's.

import { type CalendarDate, compareCalendarDates } from './dates';
import { sumNumbers } from './numbers';

export const SUPPLIER_EMAIL_SUBJECT = 'Lunch Order';
export const SEND_BY_MAIL_ERROR = 'Cannot send an email to this supplier!';

export interface SupplierOrderRow {
  readonly id: number;
  readonly supplierId: number | null;
  readonly state: string;
  readonly date: CalendarDate;
  readonly userId: number | null;
  readonly productId: number | null;
}

/** PostgreSQL ASC puts NULL last; Odoo's 'user_id, product_id' order relies on it. */
function compareNullableIds(left: number | null, right: number | null): number {
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return left - right;
}

/**
 * _get_current_orders: today's orders of the suppliers available today, in
 * the given state, ordered by user then product. An empty result when no
 * supplier is available.
 */
export function selectCurrentOrders(values: {
  readonly suppliers: readonly { readonly id: number; readonly availableToday: boolean }[];
  readonly orders: readonly SupplierOrderRow[];
  readonly state: string;
  readonly today: CalendarDate;
}): readonly number[] {
  const availableIds = new Set(
    values.suppliers.filter((supplier) => supplier.availableToday).map((supplier) => supplier.id),
  );
  if (availableIds.size === 0) return [];
  return values.orders
    .filter(
      (order) =>
        order.supplierId !== null &&
        availableIds.has(order.supplierId) &&
        order.state === values.state &&
        order.date === values.today,
    )
    .sort(
      (left, right) =>
        compareNullableIds(left.userId, right.userId) ||
        compareNullableIds(left.productId, right.productId),
    )
    .map((order) => order.id);
}

export interface EmailOrderRow {
  readonly productName: string;
  readonly note: string | null;
  readonly quantity: number;
  readonly price: number;
  readonly displayToppings: string;
  readonly userName: string;
  readonly locationId: number | null;
  readonly locationName: string | null;
  readonly locationAddress: string | null;
  readonly userId: number;
  readonly companyName: string;
  readonly currencyId: number;
}

export interface EmailSupplierValues {
  readonly partnerId: number;
  readonly name: string;
  readonly responsibleEmail: string;
}

export interface SupplierEmailOrder {
  readonly company_name: string;
  readonly currency_id: number;
  readonly supplier_id: number;
  readonly supplier_name: string;
  readonly email_from: string;
  readonly amount_total: number;
}

export interface SupplierEmailLine {
  readonly product: string;
  readonly note: string | null;
  readonly quantity: number;
  readonly price: number;
  readonly toppings: string;
  readonly username: string;
  readonly site: string | null;
}

export interface SupplierEmailSite {
  readonly name: string;
  readonly address: string | null;
}

export interface SupplierEmailSummary {
  readonly order: SupplierEmailOrder;
  readonly emailOrders: readonly SupplierEmailLine[];
  readonly emailSites: readonly SupplierEmailSite[];
}

/**
 * The template values of _send_auto_email: the order header from the first
 * order, the lines ordered by the user's lunch location, and the distinct
 * sites sorted by name. Returns null when there is no order to send.
 */
export function summarizeOrdersForEmail(values: {
  readonly orders: readonly EmailOrderRow[];
  readonly supplier: EmailSupplierValues;
}): SupplierEmailSummary | null {
  const orders = values.orders;
  if (orders.length === 0) return null;
  const first = orders[0];

  const siteById = new Map<number, SupplierEmailSite>();
  for (const order of orders) {
    if (order.locationId === null || siteById.has(order.locationId)) continue;
    siteById.set(order.locationId, {
      name: order.locationName ?? '',
      address: order.locationAddress,
    });
  }
  const sites = [...siteById.values()].sort((left, right) =>
    left.name < right.name ? -1 : left.name > right.name ? 1 : 0,
  );

  const ordersPerSite = [...orders].sort(
    (left, right) => (left.locationId ?? 0) - (right.locationId ?? 0),
  );

  return {
    order: {
      company_name: first.companyName,
      currency_id: first.currencyId,
      supplier_id: values.supplier.partnerId,
      supplier_name: values.supplier.name,
      email_from: values.supplier.responsibleEmail,
      amount_total: sumNumbers(orders.map((order) => order.price)),
    },
    emailOrders: ordersPerSite.map((order) => ({
      product: order.productName,
      note: order.note,
      quantity: order.quantity,
      price: order.price,
      toppings: order.displayToppings,
      username: order.userName,
      site: order.locationName,
    })),
    emailSites: sites,
  };
}

/** The _send_auto_email guard order: unavailable returns quietly, non-mail raises. */
export function checkSendAutoEmail(values: {
  readonly availableToday: boolean;
  readonly sendBy: string;
}): string | null {
  if (!values.availableToday) return null;
  return values.sendBy === 'mail' ? null : SEND_BY_MAIL_ERROR;
}

/** Orders older than today are not "current" in the dashboard sense. */
export function isCurrentOrder(
  order: { readonly date: CalendarDate },
  today: CalendarDate,
): boolean {
  return compareCalendarDates(order.date, today) >= 0;
}

/**
 * action_send_orders: mail suppliers send their own email, and the orders of
 * the other suppliers of today are marked sent. The notification action dict
 * is the caller's.
 */
export function planSendOrders(values: {
  readonly suppliers: readonly {
    readonly id: number;
    readonly sendBy: string;
    readonly availableToday: boolean;
  }[];
  readonly orders: readonly SupplierOrderRow[];
  readonly today: CalendarDate;
}): { readonly mailSupplierIds: readonly number[]; readonly orderIdsToSend: readonly number[] } {
  return {
    mailSupplierIds: values.suppliers
      .filter((supplier) => supplier.sendBy === 'mail')
      .map((supplier) => supplier.id),
    orderIdsToSend: selectCurrentOrders({
      suppliers: values.suppliers.filter((supplier) => supplier.sendBy !== 'mail'),
      orders: values.orders,
      state: 'ordered',
      today: values.today,
    }),
  };
}
