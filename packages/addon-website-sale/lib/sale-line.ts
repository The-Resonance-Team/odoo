// `sale.order.line` display helpers of the shop cart.
// Odoo 20 source:
// odoo-old/addons/website_sale/models/sale_order_line.py:11-263

/** One line with the price fields the cart display reads. */
export interface CartDisplayLine {
  readonly priceTotal: number;
  readonly priceSubtotal: number;
}

/**
 * `_compute_name_short` (:22-35): the product display name without the
 * internal reference, or the first line of the description.
 */
export function computeNameShort(
  productDisplayName: string | null | undefined,
  name: string,
): string {
  if (productDisplayName !== null && productDisplayName !== undefined) {
    return productDisplayName;
  }
  return name.split(/\r?\n/)[0] ?? '';
}

/** `get_description_following_lines` (:37-38): Python `splitlines`. */
export function getDescriptionFollowingLines(name: string): string[] {
  return name.split(/\r\n|\r|\n/);
}

/** `_get_line_header` (:43-47): the product name when the line has attributes. */
export function getLineHeader(input: {
  readonly hasAttributeValues: boolean;
  readonly nameShort: string;
  readonly productName: string;
}): string {
  return input.hasAttributeValues ? input.productName : input.nameShort;
}

/** `_get_order_date` (:49-55): a draft website cart always uses the current time. */
export function getOrderDate<T>(input: {
  readonly websiteId?: number | false | null;
  readonly state: string;
  readonly now: T;
  readonly fallback: T;
}): T {
  if (input.websiteId && input.state === 'draft') return input.now;
  return input.fallback;
}

export interface DisplayedUnitPriceInput {
  readonly websiteTaxDisplay?: string | false | null;
  readonly productType: string;
  readonly priceUnit: number;
  readonly displayPriceIgnoreCombo: number;
  /** `tax_ids.compute_all(...)` for one unit, closed over currency, product and partner. */
  readonly computeAll: (unitPrice: number) => {
    readonly total_excluded: number;
    readonly total_included: number;
  };
}

/**
 * `_get_displayed_unit_price` (:57-65): taxes are computed on the unit price
 * (or the combo display price) and the website display picks the field.
 */
export function getDisplayedUnitPrice(input: DisplayedUnitPriceInput): number {
  const taxDisplay =
    input.websiteTaxDisplay === 'tax_excluded' ? 'total_excluded' : 'total_included';
  const unitPrice = input.productType === 'combo' ? input.displayPriceIgnoreCombo : input.priceUnit;
  return input.computeAll(unitPrice)[taxDisplay];
}

/** Python's `round`, which is half-even. */
export function roundHalfEven(value: number, precisionDigits: number): number {
  const factor = 10 ** precisionDigits;
  const scaled = value * factor;
  const floor = Math.floor(scaled);
  const fraction = scaled - floor;
  const epsilon = Math.abs(scaled) * Number.EPSILON * 4 + Number.EPSILON;
  const rounded =
    Math.abs(fraction - 0.5) <= epsilon
      ? floor % 2 === 0
        ? floor
        : floor + 1
      : Math.round(scaled);
  return rounded / factor;
}

/**
 * `_get_displayed_quantity` (:86-90): the quantity rounded to the product
 * unit precision, as an integer when it is one.
 */
export function getDisplayedQuantity(quantity: number, precisionDigits: number): number {
  const rounded = roundHalfEven(quantity, precisionDigits);
  const integer = Math.trunc(rounded);
  return integer === rounded ? integer : rounded;
}

/** `_is_reorder_allowed` (:92-99). */
export function isReorderAllowed(input: {
  readonly hasProduct: boolean;
  readonly isAddToCartAllowed: boolean;
  readonly isProductLine: boolean;
  readonly comboItemId?: number | false | null;
}): boolean {
  return input.hasProduct && input.isAddToCartAllowed && input.isProductLine && !input.comboItemId;
}

/** `_get_cart_display_price` (:101-108): subtotal or total depending on the website. */
export function getCartDisplayPrice(input: {
  readonly websiteTaxDisplay?: string | false | null;
  readonly lines: readonly CartDisplayLine[];
}): number {
  return input.websiteTaxDisplay === 'tax_excluded'
    ? input.lines.reduce((sum, line) => sum + line.priceSubtotal, 0)
    : input.lines.reduce((sum, line) => sum + line.priceTotal, 0);
}

/**
 * `_should_show_strikethrough_price` (:132-141): the Python `and` chain keeps
 * its value: a zero discount returns the discount, a non-sellable line false,
 * otherwise the displayed unit price.
 */
export function getStrikethroughPrice(input: {
  readonly discount: number;
  readonly isSellable: boolean;
  readonly displayedUnitPrice: number;
}): number | false {
  if (!input.discount) return input.discount;
  return input.isSellable ? input.displayedUnitPrice : false;
}

/** `_is_sellable` (:143-152): a published product and not a delivery line. */
export function isSellable(input: {
  readonly hasProduct: boolean;
  readonly isPublished: boolean;
  readonly isDelivery: boolean;
}): boolean {
  return input.hasProduct && input.isPublished && !input.isDelivery;
}

/** `_get_minimum_qty_reached_message` (:181-189). */
export function getMinimumQtyReachedMessage(minimumQuantity: number): string {
  return `The minimum quantity to purchase for this product is ${formatOdooGeneral(minimumQuantity)}.`;
}

/** `_get_max_line_qty` (:191-193): the cart quantity plus what is still available. */
export function getMaxLineQty(
  productUomQty: number,
  maxAvailableQty: number | null,
): number | null {
  return maxAvailableQty === null ? null : productUomQty + maxAvailableQty;
}

/** `_get_max_available_qty` (:195-208): the tightest free minus cart quantity. */
export function getMaxAvailableQty(
  cartAndFreeQuantities: readonly {
    readonly cartQuantity: number;
    readonly freeQuantity: number;
  }[],
): number | null {
  if (cartAndFreeQuantities.length === 0) return null;
  return Math.min(
    ...cartAndFreeQuantities.map((quantities) => quantities.freeQuantity - quantities.cartQuantity),
  );
}

/** Python's `%g` with the default precision of 6 significant digits. */
export function formatOdooGeneral(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  if (value === 0) return '0';
  const precision = 6;
  const exponent = Math.floor(Math.log10(Math.abs(value)));
  if (exponent < -4 || exponent >= precision) {
    const [mantissa = '', exponentPart = '0'] = value.toExponential(precision - 1).split('e');
    const trimmed = mantissa.replace(/\.?0+$/, '');
    const exponentValue = Number(exponentPart);
    const sign = exponentValue >= 0 ? '+' : '-';
    return `${trimmed}e${sign}${String(Math.abs(exponentValue)).padStart(2, '0')}`;
  }
  const decimals = Math.max(0, precision - 1 - exponent);
  return String(Number(value.toFixed(decimals)));
}

/** `_get_shop_warning_stock` (:210-220). */
export function getShopWarningStock(input: {
  readonly availableQuantity: number;
  readonly desiredQuantity: number;
  readonly productName: string;
}): string {
  if (input.availableQuantity <= 0) return 'This product is no longer available.';
  return `You requested ${formatOdooGeneral(input.desiredQuantity)} ${input.productName}, but only ${formatOdooGeneral(input.availableQuantity)} are available in stock.`;
}

/** `_get_shop_warning_minimum_qty` (:222-230). */
export function getShopWarningMinimumQty(input: {
  readonly productName: string;
  readonly minQuantity: number;
  readonly missingQuantity: number;
}): string {
  return `${input.productName} requires a minimum of ${formatOdooGeneral(input.minQuantity)}; please add ${formatOdooGeneral(input.missingQuantity)} more to your cart.`;
}

/** `_show_line_in_cart` (:263-265). */
export function showLineInCart(input: {
  readonly isProductLine: boolean;
  readonly comboItemId?: number | false | null;
}): boolean {
  return input.isProductLine && !input.comboItemId;
}
