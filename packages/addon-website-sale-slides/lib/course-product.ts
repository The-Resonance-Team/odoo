// Pure ports of the website_sale_slides extensions of product.product,
// product.template and sale.order.line.
// Source: odoo-old/addons/website_sale_slides/models/
//   product_product.py :12-28
//   product_template.py :10-24
//   sale_order_line.py :9-11
// The ORM searches, recordsets, access rules and translations stay with the
// caller; every function takes plain values.

/** The `course` service tracking value this addon adds. */
export const SERVICE_TRACKING_COURSE = 'course';

/** The selection label of `service_tracking` (product_template.py:10-12). */
export const SERVICE_TRACKING_COURSE_LABEL = 'Course Access';

export interface AddToCartAllowedValues {
  /** `super()._is_add_to_cart_allowed()`. */
  readonly baseAllowed: boolean;
  /** `search_count([product_id = self, website_published = True], limit=1) > 0`. */
  readonly hasPublishedCourse: boolean;
}

/**
 * `product.product._is_add_to_cart_allowed` (product_product.py:12-19): a
 * product linked to a published course is addable regardless of the
 * product's own website rules.
 */
export function isAddToCartAllowed(values: AddToCartAllowedValues): boolean {
  return values.baseAllowed || values.hasPublishedCourse;
}

export interface CourseChannelName {
  readonly name: string;
  /** `slide.channel.enroll`; null is Odoo's empty selection value. */
  readonly enroll: string | null;
}

export interface MultilineDescriptionValues {
  /** `super().get_product_multiline_description_sale(*args, **kwargs)`. */
  readonly baseDescription: string;
  /** `channel_ids`, in recordset order. */
  readonly channels: readonly CourseChannelName[];
}

/**
 * `product.product.get_product_multiline_description_sale`
 * (product_product.py:21-28): payment channels replace the base description
 * with "Access to:" and their newline-joined names; a single channel has no
 * leading newline. The `_()` lookup is the identity on the en_US source.
 */
export function computeProductMultilineDescriptionSale(values: MultilineDescriptionValues): string {
  const paymentChannels = values.channels.filter((channel) => channel.enroll === 'payment');
  if (paymentChannels.length === 0) return values.baseDescription;
  const newLine = paymentChannels.length === 1 ? '' : '\n';
  return `Access to: ${newLine}${paymentChannels.map((channel) => channel.name).join('\n')}`;
}

export interface ServiceTrackingTooltipValues {
  readonly serviceTracking: string | null;
  /** `super()._prepare_service_tracking_tooltip()`. */
  readonly baseTooltip: string;
}

/** `product.template._prepare_service_tracking_tooltip` (product_template.py:14-17). */
export function prepareServiceTrackingTooltip(values: ServiceTrackingTooltipValues): string {
  if (values.serviceTracking === SERVICE_TRACKING_COURSE) {
    return 'Grant access to the eLearning course linked to this product.';
  }
  return values.baseTooltip;
}

/**
 * `product.template._get_product_types_allow_zero_price`
 * (product_template.py:19-21): the course type may be sold at zero price.
 */
export function getProductTypesAllowZeroPrice(baseTypes: readonly string[]): readonly string[] {
  return [...baseTypes, SERVICE_TRACKING_COURSE];
}

/** `product.template._service_tracking_blacklist` (product_template.py:23-24). */
export function getServiceTrackingBlacklist(baseList: readonly string[]): readonly string[] {
  return [...baseList, SERVICE_TRACKING_COURSE];
}

export interface ReorderAllowedValues {
  /** `sale.order.line.service_tracking`, related to the product. */
  readonly serviceTracking: string | null;
  /** `super()._is_reorder_allowed()`. */
  readonly baseAllowed: boolean;
}

/** `sale.order.line._is_reorder_allowed` (sale_order_line.py:9-11): a course is never reordered. */
export function isReorderAllowed(values: ReorderAllowedValues): boolean {
  return values.serviceTracking !== SERVICE_TRACKING_COURSE && values.baseAllowed;
}

/** Odoo's `(new_qty, warning)` pair returned by _verify_updated_quantity. */
export interface UpdatedQuantity {
  readonly quantity: number;
  readonly warning: string;
}

export interface VerifyUpdatedQuantityValues {
  /** `product.product.browse(product_id).service_tracking`. */
  readonly serviceTracking: string | null;
  readonly newQty: number;
  /** `super()._verify_updated_quantity(...)`. */
  readonly baseResult: UpdatedQuantity;
}

/**
 * `sale.order._verify_updated_quantity` (sale_order.py:35-40): a course line
 * cannot exceed one unit; every other product keeps the website_sale result.
 */
export function verifyUpdatedQuantity(values: VerifyUpdatedQuantityValues): UpdatedQuantity {
  if (values.serviceTracking === SERVICE_TRACKING_COURSE && values.newQty > 1) {
    return { quantity: 1, warning: 'You can only add a course once in your cart.' };
  }
  return values.baseResult;
}
