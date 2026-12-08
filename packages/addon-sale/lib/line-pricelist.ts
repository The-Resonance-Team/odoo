// _compute_pricelist_item_id (:758-768) and _compute_price_unit (:770-807) of
// odoo-old/addons/sale/models/sale_order_line.py, with _get_pricelist_kwargs
// (:906-913), _get_display_price (:870-890), _reset_price_unit (:835-850) and
// the sale override _show_discount
// (odoo-old/addons/sale/models/product_pricelist_item.py:9-14).
//
// The pricelist rule engine (_get_product_rule, product_pricelist.py:140-152)
// is an addon-product gap: the caller resolves the rule. The pricelist price
// arithmetic is addon-product's computePricelistItemPrice, and the discount
// test is its isDiscountRule. Tax-included adaptation is a caller callback.

import { isDiscountRule } from '@odoo/addon-product';
import { compareCurrencyAmounts } from '@odoo/pkg-currency';

import type { PricelistRuleFields } from '@odoo/addon-product';
import type { OpaqueId } from '@odoo/pkg-tax';

/** _get_pricelist_kwargs: what the pricelist rule engine reads. */
export interface SalePricelistRuleInput {
  readonly productId: OpaqueId;
  /** product_uom_qty or 1.0. */
  readonly quantity: number;
  readonly uomId: OpaqueId | null;
  /** order_id.date_order; opaque here. */
  readonly date: string | null;
  readonly currencyId: OpaqueId | null;
}

export interface SaleLinePricelistItemIdInput extends Omit<SalePricelistRuleInput, 'productId'> {
  readonly productId: OpaqueId | null;
  readonly displayType?: string | false | null;
  /** order_id.pricelist_id. */
  readonly pricelistId: OpaqueId | null;
  /** order_id.pricelist_id._get_product_rule(product, **kwargs); the addon-product gap. */
  readonly getProductRule: (ruleInput: SalePricelistRuleInput) => OpaqueId | null;
}

/** _compute_pricelist_item_id: no product, a display line or no pricelist gives False (null). */
export function computeSaleLinePricelistItemId(
  input: SaleLinePricelistItemIdInput,
): OpaqueId | null {
  if (!input.productId || input.displayType || !input.pricelistId) return null;
  return input.getProductRule({
    productId: input.productId,
    quantity: input.quantity || 1.0,
    uomId: input.uomId,
    date: input.date,
    currencyId: input.currencyId,
  });
}

/**
 * sale _show_discount: the per-line discount feature is on and the rule is a
 * plain discount. Source: product_pricelist_item.py:9-14 and the
 * is_plain_discount compute at product_pricelist_item.py:312-320.
 */
function showSaleDiscount(
  rule: PricelistRuleFields | null,
  discountFeatureEnabled: boolean,
): boolean {
  if (!rule || !discountFeatureEnabled) return false;
  return (
    isDiscountRule(rule) &&
    !rule.priceRound &&
    !rule.priceSurcharge &&
    !rule.priceMinMargin &&
    !rule.priceMaxMargin
  );
}

export interface SaleLinePriceUnitInput {
  /** line.order_id is set. */
  readonly hasOrder: boolean;
  readonly isDownpayment?: boolean;
  readonly isGlobalDiscount?: boolean;
  readonly qtyInvoiced: number;
  /** product_id.reinvoice_policy. */
  readonly reinvoicePolicy?: string | null;
  readonly isExpense?: boolean;
  /** line.technical_price_unit before the compute. */
  readonly technicalPriceUnit: number;
  /** line.price_unit before the compute. */
  readonly priceUnit: number;
  /** line.currency_id.rounding (already resolved to a currency). */
  readonly currencyRounding: number;
  /** context force_price_recomputation. */
  readonly forceRecompute?: boolean;
  readonly productId: OpaqueId | null;
  readonly productUomId: OpaqueId | null;
  readonly productUomQty: number;
  /** line.pricelist_item_id. */
  readonly pricelistItem?: PricelistRuleFields | null;
  /** The pricelist price, computed by the caller with addon-product's computePricelistItemPrice. */
  readonly pricelistPrice: number;
  /** _compute_price_before_discount (addon-product gap), the base of the max() when a discount shows. */
  readonly pricelistBasePrice?: number;
  /** sale.group_discount_per_so_line. */
  readonly discountFeatureEnabled?: boolean;
  /** product tax-included price then document-tax-mode adaptation; identity when absent. */
  readonly adaptPriceUnit?: (price: number) => number;
}

export interface SaleLinePriceUnitResult {
  readonly priceUnit: number;
  readonly technicalPriceUnit: number;
}

/** _get_display_price_ignore_combo: the pricelist price, capped below by its base when a discount shows. */
function getDisplayPrice(input: SaleLinePriceUnitInput): number {
  if (!showSaleDiscount(input.pricelistItem ?? null, input.discountFeatureEnabled ?? false)) {
    return input.pricelistPrice;
  }
  return Math.max(input.pricelistBasePrice ?? input.pricelistPrice, input.pricelistPrice);
}

/**
 * _compute_price_unit: skip lines whose price does not come from the product;
 * keep a manual price unless a recompute is forced; zero a line without a
 * product or UoM; otherwise reset price_unit and technical_price_unit to the
 * adapted display price.
 */
export function computeSaleLinePriceUnit(input: SaleLinePriceUnitInput): SaleLinePriceUnitResult {
  const unchanged: SaleLinePriceUnitResult = {
    priceUnit: input.priceUnit,
    technicalPriceUnit: input.technicalPriceUnit,
  };
  if (!input.hasOrder || input.isDownpayment || input.isGlobalDiscount) return unchanged;
  if (input.qtyInvoiced > 0 || (input.reinvoicePolicy === 'cost' && input.isExpense)) {
    return unchanged;
  }

  const manualPrice =
    compareCurrencyAmounts(input.technicalPriceUnit, input.priceUnit, input.currencyRounding) !== 0;
  if (!input.forceRecompute && manualPrice) return unchanged;
  if (input.forceRecompute && !input.productId && manualPrice) return unchanged;

  if (!input.productUomId || !input.productId) {
    return { priceUnit: 0.0, technicalPriceUnit: 0.0 };
  }
  const price = (input.adaptPriceUnit ?? ((value: number) => value))(getDisplayPrice(input));
  return { priceUnit: price, technicalPriceUnit: price };
}
