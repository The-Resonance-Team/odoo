// Pure ports of event_booth_sale's event.booth.category extensions.
// Source: odoo-old/addons/event_booth_sale/models/event_booth_category.py
// (pinned 67611077d3ee):
//   _check_service_tracking   :41-50
//   _compute_image_1920       :52-55
//   _compute_price            :57-63
//   _compute_price_incl       :65-74
//   _compute_price_reduce     :76-81
//   _compute_price_reduce_taxinc :83-87
// _default_product_id (:16-18) and _init_column_product_id (:89-109) are data
// installation; the tax engine and the product contextual discount are the
// caller's (pkg-tax computeAll, addon-product).

export interface BoothCategoryPriceInput {
  readonly hasProduct: boolean;
  /** product_id.list_price. */
  readonly listPrice: number;
  /** product_id.price_extra. */
  readonly priceExtra: number;
}

/**
 * `_compute_price` (event_booth_category.py:57-63): a product with a list
 * price sets the category price to list price plus extra. Odoo assigns nothing
 * otherwise, so the field keeps its value: null here.
 */
export function computeBoothCategoryPrice(input: BoothCategoryPriceInput): number | null {
  if (input.hasProduct && input.listPrice) {
    return input.listPrice + input.priceExtra;
  }
  return null;
}

export interface BoothCategoryServiceTrackingInput {
  readonly hasProduct: boolean;
  readonly productName: string;
  readonly serviceTracking: string | null;
}

/**
 * `_check_service_tracking` (event_booth_category.py:41-50): the category
 * product must be tracked as an event booth. Returns the ValidationError
 * message, or null; raising is the caller's.
 */
export function checkBoothCategoryServiceTracking(
  input: BoothCategoryServiceTrackingInput,
): string | null {
  if (input.hasProduct && input.serviceTracking !== 'event_booth') {
    return `The product, ${input.productName} , is used for Event Booth, it must have service_tracking set to "Event Booth".`;
  }
  return null;
}

export interface BoothCategoryImageInput {
  /** image_1920 before the compute. */
  readonly currentImage: string | null;
  /** product_id.image_1920. */
  readonly productImage: string | null;
}

/**
 * `_compute_image_1920` (event_booth_category.py:52-55): the category keeps
 * its own image and only takes the product's when empty.
 */
export function computeBoothCategoryImage(input: BoothCategoryImageInput): string | null {
  return input.currentImage || input.productImage;
}

/** What `account.tax.compute_all` reads on a booth category price. */
export interface BoothCategoryTaxInput {
  readonly price: number;
  /** currency_id, related to the product currency. */
  readonly currencyId: bigint | null;
  readonly productId: bigint;
  /** product_id.taxes_id. */
  readonly taxIds: readonly bigint[];
}

/** The tax engine (pkg-tax computeAll) reduced to the total included. */
export type BoothCategoryTaxComputer = (input: BoothCategoryTaxInput) => number;

export interface BoothCategoryTaxes {
  readonly currencyId: bigint | null;
  readonly productId: bigint;
  readonly taxIds: readonly bigint[];
  readonly computeTaxes: BoothCategoryTaxComputer;
}

export interface BoothCategoryPriceInclInput extends BoothCategoryTaxes {
  readonly hasProduct: boolean;
  readonly price: number;
}

/**
 * `_compute_price_incl` (event_booth_category.py:65-74): the tax-included
 * price of the category price, or zero without a product or a falsy price.
 */
export function computeBoothCategoryPriceIncl(input: BoothCategoryPriceInclInput): number {
  if (!input.hasProduct || !input.price) return 0;
  return input.computeTaxes({
    price: input.price,
    currencyId: input.currencyId,
    productId: input.productId,
    taxIds: input.taxIds,
  });
}

export interface BoothCategoryPriceReduceInput {
  readonly price: number;
  /** product_id._get_contextual_discount(), a fraction between 0 and 1. */
  readonly contextualDiscount: number;
}

/**
 * `_compute_price_reduce` (event_booth_category.py:76-81): the price after
 * the product's contextual discount.
 */
export function computeBoothCategoryPriceReduce(input: BoothCategoryPriceReduceInput): number {
  return (1.0 - input.contextualDiscount) * input.price;
}

export interface BoothCategoryPriceReduceTaxincInput extends BoothCategoryTaxes {
  /** price_reduce. */
  readonly priceReduce: number;
}

/**
 * `_compute_price_reduce_taxinc` (event_booth_category.py:83-87): the
 * tax-included reduced price, Odoo's `total_included or 0`.
 */
export function computeBoothCategoryPriceReduceTaxinc(
  input: BoothCategoryPriceReduceTaxincInput,
): number {
  const totalIncluded = input.computeTaxes({
    price: input.priceReduce,
    currencyId: input.currencyId,
    productId: input.productId,
    taxIds: input.taxIds,
  });
  return totalIncluded || 0;
}
