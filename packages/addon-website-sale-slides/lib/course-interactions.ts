// Pure ports of the website_sale_slides frontend interactions.
// Source: odoo-old/addons/website_sale_slides/static/src/interactions/
//   slides_course_fullscreen.js:5-15 (extractChannelData)
//   slides_course_join.js:12-30 (onJoinClick)
//   slides_course_quiz_edit.js:6-18 (initServiceData)
// The DOM dataset is a plain record here, and the slides/cart services stay
// with the caller: the plans only describe what the interaction does.

/** The channel values the sale extension reads from the DOM dataset. */
export interface ChannelData {
  /** `Number(data.productId)`; NaN when the dataset has no value. */
  readonly productId: number;
  readonly currencyName: string | undefined;
  readonly currencySymbol: string | undefined;
  /** `Number(data.price)`; NaN when the dataset has no value. */
  readonly price: number;
  /** `!!data.hasDiscountedPrice`: any non-empty string is true. */
  readonly hasDiscountedPrice: boolean;
}

/** A DOMStringMap: a missing attribute is undefined. */
export type Dataset = Readonly<Record<string, string | undefined>>;

function channelDataFromDataset(dataset: Dataset): ChannelData {
  return {
    productId: Number(dataset.productId),
    currencyName: dataset.currencyName,
    currencySymbol: dataset.currencySymbol,
    price: Number(dataset.price),
    hasDiscountedPrice: Boolean(dataset.hasDiscountedPrice),
  };
}

export interface ExtractChannelDataValues<Base extends Record<string, unknown>> {
  readonly dataset: Dataset;
  /** `super.extractChannelData()`. */
  readonly baseData: Base;
}

/**
 * `extractChannelData` (slides_course_fullscreen.js:5-15): the sale values,
 * then the base values spread last (so the base wins on a shared key).
 */
export function extractChannelData<Base extends Record<string, unknown>>(
  values: ExtractChannelDataValues<Base>,
): ChannelData & Base {
  return { ...channelDataFromDataset(values.dataset), ...values.baseData };
}

export interface JoinClickChannel {
  /** `channel.enroll`. */
  readonly enroll: string | null;
  /** `channel.productId`. */
  readonly productId: number;
}

export interface JoinClickValues {
  readonly channel: JoinClickChannel;
  /** `session.is_public`. */
  readonly isPublic: boolean;
}

/** The cart call of the payment branch. */
export interface AddCourseToCartPlan {
  readonly type: 'addToCart';
  readonly productTemplateId: false;
  readonly productId: number;
  readonly isBuyNow: true;
}

/** The `super.onJoinClick()` branch. */
export interface JoinCoursePlan {
  readonly type: 'join';
}

export type JoinClickPlan = AddCourseToCartPlan | JoinCoursePlan;

/**
 * `onJoinClick` (slides_course_join.js:12-30): a payment course and a logged-in
 * user add the course product to the cart as a buy-now; otherwise the normal
 * join runs. `beforeJoin`/waitFor and the cart service are the caller's.
 */
export function planJoinClick(values: JoinClickValues): JoinClickPlan {
  if (values.channel.enroll === 'payment' && !values.isPublic) {
    return {
      type: 'addToCart',
      productTemplateId: false,
      productId: values.channel.productId,
      isBuyNow: true,
    };
  }
  return { type: 'join' };
}

/**
 * `initServiceData` (slides_course_quiz_edit.js:6-18): after the base init, a
 * dataset with a channelId (a non-empty string is truthy) sets the channel's
 * sale values. The setChannel call is the caller's; null means it is skipped.
 */
export function planChannelServiceData(dataset: Dataset): ChannelData | null {
  if (!dataset.channelId) return null;
  return channelDataFromDataset(dataset);
}
