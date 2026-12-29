// Pure ports of the website_event_booth_sale booth price display patch.
// Source:
// odoo-old/addons/website_event_booth_sale/static/src/interactions/booth_registration.js
// (pinned 67611077d3ee):
//   start            :8-11
//   onBoothTypeChange :12-15
//   onBoothChange    :16-22
//   updatePrice      :23-28
// The DOM queries and class toggles stay in the caller.

/** The part of the selected booth category element the patch reads. */
export interface BoothCategoryDataset {
  /** `dataset.price`: the price as the server rendered it, a raw string. */
  readonly price?: string;
}

/**
 * `start` (:8-11): the selected category's raw dataset price, or undefined
 * when no category is selected. Odoo keeps the string here, it only parses on
 * a category change.
 */
export function selectedBoothCategoryPrice(
  selectedBoothCategory?: BoothCategoryDataset,
): string | undefined {
  return selectedBoothCategory?.price;
}

/**
 * `onBoothTypeChange` (:12-15): `parseFloat` of the new category's dataset
 * price. A missing or non-numeric price is NaN, exactly like Odoo.
 */
export function parseBoothCategoryPrice(datasetPrice?: string): number {
  return Number.parseFloat(datasetPrice ?? '');
}

/**
 * `onBoothChange` (:16-22): Odoo toggles `d-none` on the total price element
 * with `!boothCount || !categoryPrice`, so the element is hidden with no booth
 * selected or no price. The price is a raw string before the first category
 * change and a parsed number after it; both are accepted so the JavaScript
 * truthiness (a "0" string is truthy, the number 0 is not) is preserved.
 */
export function isBoothTotalPriceHidden(
  boothCount: number,
  categoryPrice: string | number | undefined,
): boolean {
  return !boothCount || !categoryPrice;
}

/**
 * `updatePrice` (:23-28): the text of the currency element is the JavaScript
 * string of `boothCount * categoryPrice`, without currency formatting or
 * rounding. Odoo only writes it when the element exists; a caller without the
 * element drops the result.
 */
export function formatBoothTotalPrice(
  boothCount: number,
  categoryPrice: string | number | undefined,
): string {
  return String(boothCount * Number(categoryPrice));
}
