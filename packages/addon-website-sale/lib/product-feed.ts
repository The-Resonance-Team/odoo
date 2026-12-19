// Google Merchant Center feed payload normalization.
// Odoo 20 sources:
// odoo-old/addons/website_sale/models/product_feed.py:63-410
// odoo-old/addons/website_sale/utils.py (gmc_format_price)
// odoo-old/addons/website_sale/const.py (GMC limits and measures)

/** The currency values the feed formatting reads. */
export interface GmcCurrency {
  readonly name: string;
  round(value: number): number;
}

/** `gmc_format_price` (utils.py): "rounded amount CURRENCY". */
export function formatGmcPrice(price: number, currency: GmcCurrency): string {
  return `${currency.round(price)} ${currency.name}`;
}

/** `urls.urljoin` used throughout the feed: one slash between base and path. */
export function urljoin(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

/** `_compute_url` (product_feed.py:73-88): the public feed URL. */
export function computeFeedUrl(input: {
  readonly baseUrl: string;
  readonly feedId: number;
  readonly accessToken: string;
  readonly target: string;
}): string {
  if (input.target !== 'gmc') throw new Error(`Unsupported feed target: ${input.target}`);
  return urljoin(
    input.baseUrl,
    `/gmc.xml?feed_id=${input.feedId}&access_token=${input.accessToken}`,
  );
}

/** `_compute_lang_id` (product_feed.py:90-93): the website language by default. */
export function computeFeedLangId(
  currentLangId: number | false | null | undefined,
  websiteDefaultLangId: number,
): number {
  return currentLangId || websiteDefaultLangId;
}

/** `_prepare_gmc_identifier` (product_feed.py:257-269): barcode as GTIN. */
export function prepareGmcIdentifier(
  barcode: string | false | null | undefined,
): Record<string, string> {
  return barcode ? { gtin: barcode, identifier_exists: 'yes' } : { identifier_exists: 'no' };
}

/** `_prepare_gmc_image_links` (product_feed.py:271-288): main image and up to 10 extras. */
export function prepareGmcImageLinks(input: {
  readonly baseUrl: string;
  readonly hasMainImage: boolean;
  readonly mainImageUrl: string;
  readonly extraImageUrls: readonly string[];
}): Record<string, unknown> {
  return {
    image_link: input.hasMainImage ? urljoin(input.baseUrl, input.mainImageUrl) : '',
    additional_image_link: input.extraImageUrls
      .slice(0, 10)
      .map((url) => urljoin(input.baseUrl, url)),
  };
}

/** `_prepare_gmc_weight_info` (product_feed.py:346-360). */
export function prepareGmcWeightInfo(
  weight: number | false | null | undefined,
  uomName: string | false | null | undefined,
): Record<string, string> {
  return weight ? { product_weight: `${weight} ${uomName ?? ''}` } : {};
}

/** `_prepare_gmc_stock_info` (product_feed.py:362-364). */
export function prepareGmcStockInfo(isSoldOut: boolean): {
  readonly availability: 'out_of_stock' | 'in_stock';
} {
  return { availability: isSoldOut ? 'out_of_stock' : 'in_stock' };
}

/** `_prepare_gmc_additional_info` (product_feed.py:366-410). */
export interface GmcAdditionalInfoInput {
  /** Already split and ordered direct attribute values. */
  readonly directAttributes: Readonly<Record<string, string>>;
  readonly otherAttributes: Readonly<Record<string, string>>;
  readonly productType: string;
  /** Public category display names sorted by sequence. */
  readonly categoryDisplayNames: readonly string[];
  /** Product tag names sorted by sequence. */
  readonly tagNames: readonly string[];
  readonly variantCount: number;
  readonly templateId: number;
}

export function prepareGmcAdditionalInfo(input: GmcAdditionalInfoInput): Record<string, unknown> {
  const additionalInfo: Record<string, unknown> = {
    gmc_direct_attributes: Object.entries(input.directAttributes),
    product_detail: Object.entries(input.otherAttributes),
    is_bundle: input.productType === 'combo' ? 'yes' : 'no',
    product_type: input.categoryDisplayNames.slice(0, 5).map((name) => name.replace(/\//g, '>')),
    custom_label: input.tagNames.slice(0, 5).map((name, index) => [`custom_label_${index}`, name]),
  };
  if (input.variantCount > 1) additionalInfo.item_group_id = input.templateId;
  return additionalInfo;
}

/** Units Google Merchant Center accepts for comparison prices (const.py). */
export const GMC_SUPPORTED_UOM: ReadonlySet<string> = new Set([
  'oz',
  'lb',
  'mg',
  'g',
  'kg',
  'floz',
  'pt',
  'ct',
  'qt',
  'gal',
  'ml',
  'cl',
  'l',
  'cbm',
  'in',
  'ft',
  'yd',
  'cm',
  'm',
  'sqft',
  'sqm',
]);

/** Odoo `float_round` HALF-UP: ties away from zero, with the Odoo epsilon guard. */
export function roundHalfUp(value: number, precisionDigits: number): number {
  if (value === 0) return 0;
  const factor = 10 ** precisionDigits;
  const normalized = value * factor;
  const epsilon = 2 ** (Math.log2(Math.abs(normalized)) - 50);
  return (Math.sign(normalized) * Math.round(Math.abs(normalized) + epsilon)) / factor;
}

/** Odoo `float_is_zero` at a number of decimal digits. */
export function isZeroAtPrecision(value: number, precisionDigits: number): boolean {
  return value === 0 || Math.abs(roundHalfUp(value, precisionDigits)) < 10 ** -precisionDigits;
}

/** A datetime as the feed writes it: naive UTC, minutes, explicit offset. */
export function formatGmcEffectiveDate(date: Date): string {
  return `${date.toISOString().slice(0, 16)}+00:00`;
}

/** The combination values `_prepare_gmc_price_info` reads (product_feed.py:290-344). */
export interface GmcCombinationInfo {
  readonly preventSale: boolean;
  readonly listPrice: number;
  readonly price: number;
  readonly currency: GmcCurrency;
  readonly hasDiscountedPrice: boolean;
  readonly discountStartDate?: Date | false | null;
  readonly discountEndDate?: Date | false | null;
  readonly baseUnitName?: string | false | null;
}

/**
 * `_prepare_gmc_price_info` (product_feed.py:290-344): an empty object when
 * the product is not for sale, otherwise the list price, the sale price with
 * its effective dates and the comparison unit price.
 */
export function prepareGmcPriceInfo(input: {
  readonly combinationInfo: GmcCombinationInfo;
  readonly productBaseUnitCount?: number | false | null;
}): Record<string, unknown> {
  const info = input.combinationInfo;
  if (info.preventSale) return {};

  const priceInfo: Record<string, unknown> = {
    price: formatGmcPrice(info.listPrice, info.currency),
  };
  if (info.hasDiscountedPrice) {
    priceInfo.sale_price = formatGmcPrice(info.price, info.currency);
    if (info.discountStartDate && info.discountEndDate) {
      priceInfo.sale_price_effective_date = `${formatGmcEffectiveDate(info.discountStartDate)}/${formatGmcEffectiveDate(info.discountEndDate)}`;
    }
  }

  const baseUnitName = info.baseUnitName;
  if (baseUnitName && input.productBaseUnitCount) {
    const match = /(\d+)?\s*([a-z]+)/.exec(baseUnitName.trim().toLowerCase());
    if (match) {
      const baseCount = match[1] || '1';
      const baseUnit = match[2] as string;
      const count = input.productBaseUnitCount * Number.parseInt(baseCount, 10);
      if (GMC_SUPPORTED_UOM.has(baseUnit) && !isZeroAtPrecision(count, 2)) {
        priceInfo.unit_pricing_measure = `${roundHalfUp(count, 2)}${baseUnit}`;
        priceInfo.unit_pricing_base_measure = `${baseCount}${baseUnit}`;
      }
    }
  }
  return priceInfo;
}
