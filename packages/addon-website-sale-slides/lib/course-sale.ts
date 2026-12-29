// Pure ports of the website_sale_slides sale.order extension and its website
// controllers.
// Source: odoo-old/addons/website_sale_slides/
//   models/sale_order.py:9-33 (_action_confirm)
//   controllers/sale.py:10-21 (_prepare_shop_payment_confirmation_values)
//   controllers/slides.py:12-31 (get_course_products, _prepare_additional_channel_values)
// Odoo test: tests/test_course_purchase_flow.py:28-77 (test_course_purchase_flow).
// The searches, recordsets, write calls and _action_add_members stay with the
// caller.

import { formatAmount } from './amount';
import type { CurrencyFormat, LanguageFormat } from './amount';

export interface CourseSaleOrder {
  readonly id: bigint;
  /** `partner_id`; null is empty. */
  readonly partnerId: bigint | null;
}

export interface CourseSaleOrderLine {
  readonly orderId: bigint;
  /** `product_id`; null is empty. */
  readonly productId: bigint | null;
}

export interface CourseSaleChannel {
  readonly id: bigint;
  /** `product_id`; null is empty. */
  readonly productId: bigint | null;
  /** `enroll`; null is empty. */
  readonly enroll: string | null;
}

export interface CourseMembershipPlan {
  readonly orderId: bigint;
  readonly partnerId: bigint | null;
  /** The channels `_action_add_members` receives, in recordset union order. */
  readonly channelIds: readonly bigint[];
}

export interface CourseChannelMembershipValues {
  /** The confirmed orders (self), in recordset order. */
  readonly orders: readonly CourseSaleOrder[];
  /** `sale.order.line.search([order_id in self.ids])`, in search order. */
  readonly orderLines: readonly CourseSaleOrderLine[];
  /** The slide.channel records the product search can return, in search order. */
  readonly channels: readonly CourseSaleChannel[];
}

/**
 * `_action_confirm` (sale_order.py:9-33): for every order line whose product is
 * a channel product, the payment channels of that product are unioned into
 * the order's channels; each order then adds its partner to them. The union
 * keeps first occurrence order and never repeats a channel. Every order has
 * an entry, even when it has no matching line (the empty call adds nothing).
 */
export function planCourseChannelMemberships(
  values: CourseChannelMembershipValues,
): readonly CourseMembershipPlan[] {
  const lineProductIds = new Set<bigint>();
  for (const line of values.orderLines) {
    if (line.productId !== null) lineProductIds.add(line.productId);
  }
  const relatedChannels = values.channels.filter(
    (channel) =>
      channel.enroll === 'payment' &&
      channel.productId !== null &&
      lineProductIds.has(channel.productId),
  );
  const channelProductIds = new Set(relatedChannels.map((channel) => channel.productId));

  const channelIdsByOrder = new Map<bigint, bigint[]>(values.orders.map((order) => [order.id, []]));
  for (const line of values.orderLines) {
    if (line.productId === null || !channelProductIds.has(line.productId)) continue;
    const channelIds = channelIdsByOrder.get(line.orderId);
    if (!channelIds) continue;
    for (const channel of relatedChannels) {
      if (channel.productId === line.productId && !channelIds.includes(channel.id)) {
        channelIds.push(channel.id);
      }
    }
  }

  return values.orders.map((order) => ({
    orderId: order.id,
    partnerId: order.partnerId,
    channelIds: channelIdsByOrder.get(order.id) ?? [],
  }));
}

/** One slide.channel.partner record, the fields the confirmation map keys and stores. */
export interface CourseChannelPartner {
  readonly channelId: bigint;
  readonly partnerId: bigint | null;
}

export interface CourseMembershipsValues {
  /** The `course_memberships` key; absent when no order line product has a course. */
  readonly courseMemberships?: ReadonlyMap<bigint, CourseChannelPartner>;
}

export interface PrepareCourseMembershipsValues {
  /** `order.order_line`; each product's `channel_ids` union. */
  readonly orderLines: readonly { readonly productChannelIds: readonly bigint[] }[];
  /** `order.partner_id.id`; null is Odoo's False. */
  readonly partnerId: bigint | null;
  /** `slide.channel.partner.search([partner_id = order.partner_id, channel_id in channel_ids])`. */
  readonly channelPartners: readonly CourseChannelPartner[];
}

/**
 * `_prepare_shop_payment_confirmation_values` (sale.py:10-21): when any order
 * line product is linked to a course, the confirmation values gain a map of
 * each channel to its membership of the order partner. The search is the
 * caller's; a partner can have one membership per channel, and Odoo's dict
 * comprehension keeps the last record for a repeated channel.
 */
export function prepareCourseMemberships(
  values: PrepareCourseMembershipsValues,
): CourseMembershipsValues {
  const channelIds: bigint[] = [];
  for (const line of values.orderLines) {
    for (const channelId of line.productChannelIds) {
      if (!channelIds.includes(channelId)) channelIds.push(channelId);
    }
  }
  if (channelIds.length === 0) return {};

  const courseMemberships = new Map<bigint, CourseChannelPartner>();
  for (const channelPartner of values.channelPartners) {
    if (channelPartner.partnerId !== values.partnerId) continue;
    if (!channelIds.includes(channelPartner.channelId)) continue;
    courseMemberships.set(channelPartner.channelId, channelPartner);
  }
  return { courseMemberships };
}

/** The subset of `_get_combination_info_variant()` passed to the channel template. */
export type ChannelProductInfo = Readonly<Record<string, unknown>>;

export interface ChannelProductInfoValues {
  /** `channel.enroll`; null is empty. */
  readonly enroll: string | null;
  /** The product after the ACL search; null is an empty recordset. */
  readonly productId: bigint | null;
  /** `product._get_combination_info_variant()`. */
  readonly productInfo: ChannelProductInfo;
}

/**
 * `_prepare_additional_channel_values` (slides.py:21-31): only a payment channel
 * sets `product_info`, to the variant info when the product exists and to
 * Odoo's False (null here) otherwise. `undefined` means the key is absent.
 */
export function computeChannelProductInfo(
  values: ChannelProductInfoValues,
): ChannelProductInfo | null | undefined {
  if (values.enroll !== 'payment') return undefined;
  if (values.productId === null) return null;
  return values.productInfo;
}

export interface CourseProductOptionValues {
  readonly id: bigint;
  readonly name: string;
  /** `list_price`. */
  readonly listPrice: number;
  /** `currency_id`. */
  readonly currency: CurrencyFormat;
}

export interface CourseProductOption {
  readonly id: bigint;
  readonly name: string;
}

export interface BuildCourseProductOptionsValues {
  /** The products of `search([service_tracking = 'course'])`, in search order. */
  readonly products: readonly CourseProductOptionValues[];
  /** The current language, for `format_amount`. */
  readonly language: LanguageFormat;
}

/**
 * `get_course_products` (slides.py:12-19): each course product becomes its id
 * and `"{name} ({format_amount(env, list_price, currency_id)})"`.
 */
export function buildCourseProductOptions(
  values: BuildCourseProductOptionsValues,
): readonly CourseProductOption[] {
  return values.products.map((product) => ({
    id: product.id,
    name: `${product.name} (${formatAmount({
      amount: product.listPrice,
      currency: product.currency,
      language: values.language,
    })})`,
  }));
}
