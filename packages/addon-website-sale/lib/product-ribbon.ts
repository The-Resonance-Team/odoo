// `product.ribbon` display classes, automatic assignment and ribbon selection.
// Odoo 20 sources:
// odoo-old/addons/website_sale/models/product_ribbon.py:106-140
// odoo-old/addons/website_sale/models/product_template.py:1833-1860

/** The ribbon values the decisions read. */
export interface ProductRibbonFacts {
  readonly id: number;
  readonly assign: string;
  readonly newPeriod: number;
  readonly style: string;
  readonly position: string;
}

/** Product values the automatic assignment reads. */
export interface RibbonProductFacts {
  readonly publishDate?: Date | false | null;
  readonly isSoldOut: boolean;
}

/** Price values available on the shop and product pages. */
export interface RibbonPriceData {
  readonly basePrice?: number;
  readonly priceReduce?: number;
  readonly compareListPrice?: number;
  readonly price?: number;
  readonly hasDiscountedPrice?: boolean;
}

/**
 * `_get_css_classes` (product_ribbon.py:106-125): the style class followed by
 * the position class.
 */
export function getRibbonCssClasses(
  ribbon: Pick<ProductRibbonFacts, 'style' | 'position'>,
): string {
  let cssClasses = '';
  if (ribbon.style === 'ribbon') cssClasses += 'o_wsale_ribbon';
  if (ribbon.style === 'tag') cssClasses += 'o_wsale_badge';
  if (ribbon.position === 'left') cssClasses += ' o_left';
  if (ribbon.position === 'right') cssClasses += ' o_right';
  return cssClasses;
}

function hasPriceData(priceData: RibbonPriceData | null | undefined): priceData is RibbonPriceData {
  return Boolean(priceData && Object.keys(priceData).length > 0);
}

function daysSince(today: Date, publishDate: Date): number {
  // Python timedelta.days truncates toward negative infinity.
  return Math.floor((today.getTime() - publishDate.getTime()) / 86_400_000);
}

/**
 * `_is_applicable_for` (product_ribbon.py:127-170): a sale ribbon needs a
 * price discount, a new ribbon a publish date inside `new_period` days, and an
 * out-of-stock ribbon a sold-out product.
 */
export function isRibbonApplicableFor(
  ribbon: Pick<ProductRibbonFacts, 'assign' | 'newPeriod'>,
  product: RibbonProductFacts | undefined,
  priceData: RibbonPriceData | null | undefined,
  today: Date,
): boolean {
  if (
    ribbon.assign === 'sale' &&
    hasPriceData(priceData) &&
    ((priceData.basePrice !== undefined &&
      priceData.priceReduce !== undefined &&
      priceData.basePrice > priceData.priceReduce) ||
      (priceData.compareListPrice !== undefined &&
        priceData.price !== undefined &&
        priceData.compareListPrice > priceData.price) ||
      Boolean(priceData.hasDiscountedPrice))
  ) {
    return true;
  }

  const publishDate = product?.publishDate;
  if (
    ribbon.assign === 'new' &&
    publishDate instanceof Date &&
    ribbon.newPeriod >= daysSince(today, publishDate)
  ) {
    return true;
  }

  if (product && ribbon.assign === 'out_of_stock' && product.isSoldOut) return true;
  return false;
}

/**
 * `_get_ribbon` (product_template.py:1833-1860): the variant ribbon, then the
 * template ribbon, then the first applicable automatically assigned ribbon.
 */
export function selectRibbon(input: {
  readonly variantRibbonId?: number | false | null;
  readonly templateRibbonId?: number | false | null;
  readonly autoAssignRibbons: readonly ProductRibbonFacts[];
  readonly product?: RibbonProductFacts;
  readonly priceData?: RibbonPriceData | null;
  readonly today: Date;
}): number | undefined {
  const ribbon = input.variantRibbonId || input.templateRibbonId;
  if (ribbon) return ribbon;
  for (const candidate of input.autoAssignRibbons) {
    if (isRibbonApplicableFor(candidate, input.product, input.priceData, input.today)) {
      return candidate.id;
    }
  }
  return undefined;
}
