// Pure port of lunch.order computes, constraints and action decisions
// (addons/lunch/models/lunch_order.py, pinned 67611077d3ee). Recordsets,
// writes, images and mail delivery stay with the caller; the merge machinery
// is in lunch-order-merge.

import { LUNCH_ORDER_STATE_SELECTION, type LunchOrderState } from './common';
import type { CalendarDate } from './dates';

export { LUNCH_ORDER_STATE_SELECTION };
export type { LunchOrderState };

/** The field defaults of lunch.order. */
export const LUNCH_ORDER_DEFAULTS = {
  quantity: 1,
  state: 'new',
  active: true,
  notified: false,
} as const;

export const WALLET_CHECK_MESSAGE =
  'Oh no! You don’t have enough money in your wallet to order your selected lunch! Contact your lunch manager to add some money to your wallet.';
export const VENDOR_UNAVAILABLE_MESSAGE =
  'The vendor related to this order is not available at the selected date.';
export const VENDOR_UNAVAILABLE_TODAY_MESSAGE =
  'The vendor related to this order is not available today.';
export const PRODUCT_UNAVAILABLE_MESSAGE = 'Product is no longer available.';
export const LUNCH_NOTIFICATION_SUBJECT = 'Lunch notification';

export const TOPPING_QUANTITY_ERRORS = {
  '1_more': 'You should order at least one %s',
  '1': 'You have to order one and only one %s',
} as const;

/** _order = 'id desc'. */
export function compareOrderOrder(
  left: { readonly id: number },
  right: { readonly id: number },
): number {
  return right.id - left.id;
}

export function isOrderEditable(state: string): boolean {
  return state !== 'sent' && state !== 'confirmed';
}

/** _compute_total_price: quantity times the product plus all topping prices. */
export function computeOrderTotalPrice(values: {
  readonly quantity: number;
  readonly productPrice: number;
  readonly toppingPrices: readonly number[];
}): number {
  const toppings = values.toppingPrices.reduce((total, price) => total + price, 0);
  return values.quantity * (values.productPrice + toppings);
}

/** _compute_display_toppings: names joined with ' + '. */
export function computeDisplayToppings(toppingNames: readonly string[]): string {
  return toppingNames.join(' + ');
}

export interface ToppingQuantityLine {
  readonly availableToppings: readonly [boolean, boolean, boolean];
  readonly toppingQuantities: readonly [string, string, string];
  /** Toppings of each category, already filtered by topping_category. */
  readonly toppingIdsByCategory: readonly [readonly number[], readonly number[], readonly number[]];
  readonly toppingLabels: readonly [string, string, string];
}

/** The _check_topping_quantity constraint: the first failing category message, or null. */
export function checkToppingQuantities(line: ToppingQuantityLine): string | null {
  for (let index = 1; index <= 3; index += 1) {
    const availability = line.availableToppings[index - 1];
    const quantity = line.toppingQuantities[index - 1];
    const toppings = line.toppingIdsByCategory[index - 1];
    const label = line.toppingLabels[index - 1];
    if (availability && quantity !== '0_more') {
      const valid = quantity === '1' ? toppings.length === 1 : toppings.length > 0;
      if (!valid) {
        const template = TOPPING_QUANTITY_ERRORS[quantity as keyof typeof TOPPING_QUANTITY_ERRORS];
        return template.replace('%s', label);
      }
    }
  }
  return null;
}

/** _compute_available_on_date delegates to the supplier; the supplier flag is an input. */
export function computeOrderAvailableOnDate(supplierAvailableOnDate: boolean): boolean {
  return supplierAvailableOnDate;
}

/** _compute_order_deadline_passed: past dates are passed, today follows the supplier. */
export function computeOrderDeadlinePassed(values: {
  readonly date: CalendarDate;
  readonly today: CalendarDate;
  readonly supplierOrderDeadlinePassed: boolean;
}): boolean {
  if (values.date < values.today) return true;
  if (values.date === values.today) return values.supplierOrderDeadlinePassed;
  return false;
}

/** _compute_display_reorder_button. */
export function computeDisplayReorderButton(values: {
  readonly showReorderButton: boolean;
  readonly state: string;
  readonly supplierAvailableToday: boolean;
}): boolean {
  return values.showReorderButton && values.state === 'confirmed' && values.supplierAvailableToday;
}

export interface UserOrderRow {
  readonly userId: number;
  readonly date: CalendarDate;
  readonly price: number;
}

/**
 * _compute_display_add_button: the wallet, minus the user's other new orders
 * of the same date, must cover this order.
 */
export function computeDisplayAddButton(values: {
  readonly newOrders: readonly UserOrderRow[];
  readonly walletBalance: number;
  readonly order: UserOrderRow;
}): boolean {
  const userNewOrders = values.newOrders.filter(
    (row) => row.userId === values.order.userId && row.date === values.order.date,
  );
  const price = userNewOrders.reduce((total, row) => total + row.price, 0);
  return values.walletBalance - price >= values.order.price;
}

/** _compute_available_toppings: a non-zero count of toppings per category. */
export function computeAvailableToppings(
  counts: readonly [number, number, number],
): readonly [boolean, boolean, boolean] {
  return [counts[0] > 0, counts[1] > 0, counts[2] > 0];
}

/** _compute_product_images: the product image, else the category image. */
export function computeOrderProductImages(values: {
  readonly productImage1920: string | null;
  readonly categoryImage1920: string | null;
  readonly productImage128: string | null;
  readonly categoryImage128: string | null;
}): { readonly image1920: string | null; readonly image128: string | null } {
  return {
    image1920: values.productImage1920 || values.categoryImage1920,
    image128: values.productImage128 || values.categoryImage128,
  };
}

/** _check_wallet: the message when the balance is negative, else null. */
export function checkWallet(balance: number): string | null {
  return balance < 0 ? WALLET_CHECK_MESSAGE : null;
}

export type OrderActionPlan =
  | { readonly action: 'order'; readonly state: 'ordered' }
  | { readonly action: 'blocked'; readonly message: string };

/** action_order's guards, in source order, then the state write. */
export function planOrderAction(values: {
  readonly availableOnDate: boolean;
  readonly productActive: boolean;
}): OrderActionPlan {
  if (!values.availableOnDate) return { action: 'blocked', message: VENDOR_UNAVAILABLE_MESSAGE };
  if (!values.productActive) return { action: 'blocked', message: PRODUCT_UNAVAILABLE_MESSAGE };
  return { action: 'order', state: 'ordered' };
}

/** action_reorder's availability guard. */
export function checkReorder(supplierAvailableToday: boolean): string | null {
  return supplierAvailableToday ? null : VENDOR_UNAVAILABLE_TODAY_MESSAGE;
}

export type OrderStateAction = 'confirm' | 'cancel' | 'reset' | 'send';

/** The state each button action writes. */
export function stateAfterAction(action: OrderStateAction): LunchOrderState {
  switch (action) {
    case 'confirm':
      return 'confirmed';
    case 'cancel':
      return 'cancelled';
    case 'reset':
      return 'ordered';
    case 'send':
      return 'sent';
  }
}

export interface OrderNotifyRow {
  readonly id: number;
  readonly notified: boolean;
  readonly userId: number;
  readonly partnerId: number;
  readonly companyId: number;
  readonly lang: string;
}

export interface NotifyTranslation {
  readonly subject: string;
  readonly body: string;
}

export interface OrderNotification {
  readonly userId: number;
  readonly partnerId: number;
  readonly subject: string;
  readonly body: string;
}

export interface OrderNotifyPlan {
  readonly orderIds: readonly number[];
  readonly notifications: readonly OrderNotification[];
}

/**
 * action_notify: notified orders are dropped, each user is notified once, and
 * the (company, language) translation is cached. Translations are supplied by
 * key 'companyId:lang'; a missing one falls back to the default message.
 */
export function planOrderNotify(values: {
  readonly orders: readonly OrderNotifyRow[];
  readonly translations?: Readonly<Record<string, NotifyTranslation>>;
  readonly defaultBody?: string;
}): OrderNotifyPlan {
  const pending = values.orders.filter((order) => !order.notified);
  const seenUsers = new Set<number>();
  const cache = new Map<string, NotifyTranslation>();
  const notifications: OrderNotification[] = [];
  for (const order of pending) {
    if (seenUsers.has(order.userId)) continue;
    const key = `${order.companyId}:${order.lang}`;
    let translation = cache.get(key);
    if (!translation) {
      translation = values.translations?.[key] ?? {
        subject: LUNCH_NOTIFICATION_SUBJECT,
        body: values.defaultBody ?? '',
      };
      cache.set(key, translation);
    }
    notifications.push({
      userId: order.userId,
      partnerId: order.partnerId,
      subject: translation.subject,
      body: translation.body,
    });
    seenUsers.add(order.userId);
  }
  return { orderIds: pending.map((order) => order.id), notifications };
}
