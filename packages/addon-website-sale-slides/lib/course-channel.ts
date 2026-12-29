// Pure ports of the website_sale_slides extension of slide.channel.
// Source: odoo-old/addons/website_sale_slides/models/slide_channel.py:10-94.
// Odoo test: odoo-old/addons/website_sale_slides/tests/test_course_purchase_flow.py
//   test_course_product_published_synch :79-126.
// The searches, _read_group, writes and the currency record stay with the
// caller; the plans return the values to write.

import { checkSlideChannelProductId } from '@odoo/addon-slides';
import type { SlideChannelProductCheckValues, SlidesConstraintError } from '@odoo/addon-slides';

/** The enroll policy this addon adds (`payment`). */
export const PAYMENT_ENROLL = 'payment';

/** The `enroll` selection entry (slide_channel.py:15-17). */
export const PAYMENT_ENROLL_OPTION = { value: PAYMENT_ENROLL, label: 'On payment' } as const;

/**
 * The `ondelete` of the payment selection value (slide_channel.py:15-17):
 * `lambda recs: recs.write({'enroll': 'invite'})`.
 */
export const PAYMENT_ENROLL_DELETE_VALUES = { enroll: 'invite' } as const;

/** The `product_id` domain (slide_channel.py:18-19). */
export const COURSE_PRODUCT_DOMAIN = [['service_tracking', '=', 'course']] as const;

/**
 * `_get_default_product_id` (slide_channel.py:10-13): the search is limited
 * to two course products, so only a single product becomes the default; zero
 * or several give Odoo's False. The ids are the search result in order.
 */
export function getDefaultCourseProductId(courseProductIds: readonly bigint[]): bigint | false {
  return courseProductIds.length === 1 ? courseProductIds[0]! : false;
}

/** One row of sale.report, the fields the revenue domain and group read. */
export interface SaleReportRevenueRow {
  readonly state: string;
  /** `product_id`; null is Odoo's empty many2one. */
  readonly productId: bigint | null;
  readonly priceTotal: number;
}

export interface RevenueChannel {
  readonly id: bigint;
  /** The `product_id` of the channel; null is empty. */
  readonly productId: bigint | null;
}

export interface ProductSaleRevenueValues {
  /** The channels to compute, in recordset order. */
  readonly channels: readonly RevenueChannel[];
  /** The sale.report rows matching the revenue domain before grouping. */
  readonly reportRows: readonly SaleReportRevenueRow[];
  /** `sale.report._get_done_states()`. */
  readonly doneStates: readonly string[];
}

/**
 * `_compute_product_sale_revenues` (slide_channel.py:30-41): the domain keeps
 * the done order states and the products of the channels; `_read_group`
 * sums `price_total` per product, and each channel takes its product's sum
 * or 0. Summing the matching rows gives the same per-product total as the
 * group. Odoo sums with SQL numeric, here with JavaScript numbers.
 */
export function computeProductSaleRevenues(
  values: ProductSaleRevenueValues,
): ReadonlyMap<bigint, number> {
  const totals = new Map<bigint, number>();
  for (const row of values.reportRows) {
    if (!values.doneStates.includes(row.state)) continue;
    if (row.productId === null) continue;
    totals.set(row.productId, (totals.get(row.productId) ?? 0) + row.priceTotal);
  }
  const revenues = new Map<bigint, number>();
  for (const channel of values.channels) {
    revenues.set(channel.id, channel.productId === null ? 0 : (totals.get(channel.productId) ?? 0));
  }
  return revenues;
}

export interface CourseChannelState {
  readonly id: bigint;
  readonly isPublished: boolean;
  /** `product_id`; null is empty. */
  readonly productId: bigint | null;
}

export interface CourseProductState {
  readonly id: bigint;
  readonly isPublished: boolean;
}

export interface ProductPublishSyncValues {
  /** The channels the method runs on (self), in recordset order. */
  readonly channels: readonly CourseChannelState[];
  /** The products the channels can link, with their current publish flag. */
  readonly products: readonly CourseProductState[];
  /** `product_id` of every published slide.channel, the _read_group source. */
  readonly publishedChannelProductIds: readonly bigint[];
}

export interface ProductPublishPlan {
  /** Products to write `is_published = True`, in channel order. */
  readonly publishProductIds: readonly bigint[];
  /** Products to write `is_published = False`, in channel order. */
  readonly unpublishProductIds: readonly bigint[];
}

/**
 * `_synchronize_product_publish` (slide_channel.py:55-72): first every
 * product of a published channel is published; then the products of the
 * unpublished channels are unpublished unless a published channel (anywhere,
 * not only in `channels`) still uses them. The plan is empty for an empty
 * recordset; the writes themselves are the caller's.
 */
export function planProductPublishSync(values: ProductPublishSyncValues): ProductPublishPlan {
  if (values.channels.length === 0) {
    return { publishProductIds: [], unpublishProductIds: [] };
  }
  const productsById = new Map(values.products.map((product) => [product.id, product]));
  const publishProductIds: bigint[] = [];
  for (const channel of values.channels) {
    if (!channel.isPublished || channel.productId === null) continue;
    const product = productsById.get(channel.productId);
    if (!product || product.isPublished) continue;
    if (!publishProductIds.includes(channel.productId)) {
      publishProductIds.push(channel.productId);
    }
  }

  const unpublishedProductIds: bigint[] = [];
  for (const channel of values.channels) {
    if (channel.isPublished || channel.productId === null) continue;
    if (!unpublishedProductIds.includes(channel.productId)) {
      unpublishedProductIds.push(channel.productId);
    }
  }
  const usedProductIds = new Set(values.publishedChannelProductIds);
  return {
    publishProductIds,
    unpublishProductIds: unpublishedProductIds.filter((id) => !usedProductIds.has(id)),
  };
}

/**
 * `action_view_sales` (slide_channel.py:74-77): the domain replacing the
 * action's own. The action lookup from its xml id is the caller's.
 */
export function computeSaleReportActionDomain(
  productIds: readonly bigint[],
): readonly (readonly ['product_id', 'in', readonly bigint[]])[] {
  return [['product_id', 'in', productIds]];
}

export interface CourseOfferProduct {
  /** `currency_id.name`. */
  readonly currencyName: string;
}

/** The subset of `_get_combination_info_variant()` this addon reads. */
export interface CourseProductCombinationInfo {
  readonly price?: number;
}

export interface CourseOfferJsonld {
  readonly '@type': 'Offer';
  readonly price: number;
  readonly priceCurrency: string;
}

export interface CourseOfferJsonldValues {
  /** `product_id`; null is an empty recordset. */
  readonly product: CourseOfferProduct | null;
  readonly productInfo: CourseProductCombinationInfo;
}

/**
 * `_build_course_offer_jsonld_vals` (slide_channel.py:85-94): no product gives
 * None; otherwise the variant price (0 when the key is missing) in the
 * product's currency.
 */
export function buildCourseOfferJsonldVals(
  values: CourseOfferJsonldValues,
): CourseOfferJsonld | null {
  if (values.product === null) return null;
  return {
    '@type': 'Offer',
    price: values.productInfo.price === undefined ? 0 : values.productInfo.price,
    priceCurrency: values.product.currencyName,
  };
}

export interface MergeCourseDetailJsonldValues<Base extends Record<string, unknown>> {
  /** `super()._build_course_detail_jsonld_vals()`. */
  readonly baseVals: Base;
  readonly offer: CourseOfferJsonld | null;
}

/**
 * `_build_course_detail_jsonld_vals` (slide_channel.py:79-83): a truthy offer
 * is stored under `offers`; a None offer leaves the base values untouched.
 */
export function mergeCourseDetailJsonldVals<Base extends Record<string, unknown>>(
  values: MergeCourseDetailJsonldValues<Base>,
): Base & { readonly offers?: CourseOfferJsonld } {
  if (values.offer === null) return values.baseVals;
  return { ...values.baseVals, offers: values.offer };
}

/**
 * `_product_id_check` (slide_channel.py:25-28): a payment channel needs a
 * product. The SQL check lives in @odoo/addon-slides; this entry point keeps
 * the addon's constraint name available without duplicating the predicate.
 */
export function checkCourseChannelProduct(
  values: SlideChannelProductCheckValues,
): SlidesConstraintError | null {
  return checkSlideChannelProductId(values);
}
