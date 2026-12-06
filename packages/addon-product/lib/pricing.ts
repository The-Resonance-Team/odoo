// Pure port of Odoo 20 product price fields and the arithmetic of the
// pricelist item price rule. The ORM parts (recordsets, currencies, UoM
// resolution) stay with the caller and are named at each step.
//
// Sources:
//   odoo-old/addons/product/models/product_template.py:1051-1102
//   odoo-old/addons/product/models/product_product.py:461-475,1350-1384
//   odoo-old/addons/product/models/product_pricelist_item.py:483-487,546-606

import { computePrice, type UnitOfMeasure } from '@odoo/addon-uom';
import { floatRound } from '@odoo/pkg-currency/float-round';

import { isFalsy, orDefault } from './python-value';

export interface AttributeValuePriceExtra {
  readonly priceExtra: number;
}

/** price_extra = sum(product_template_attribute_value_ids.mapped('price_extra')). Source: product_product.py:462-464. */
export function computeProductPriceExtra(
  attributeValues: readonly AttributeValuePriceExtra[],
): number {
  return attributeValues.reduce((sum, attributeValue) => sum + attributeValue.priceExtra, 0);
}

/** lst_price = list_price + price_extra. Source: product_product.py:467-469. */
export function computeProductLstPrice(listPrice: number, priceExtra: number): number {
  return listPrice + priceExtra;
}

/** Template _get_attributes_extra_price: sum(context current_attributes_price_extra). Source: product_template.py:1067-1070. */
export function getTemplateAttributesExtraPrice(
  currentAttributesPriceExtra: readonly number[],
): number {
  return currentAttributesPriceExtra.reduce((sum, extra) => sum + extra, 0);
}

/** Variant _get_attributes_extra_price: (lst_price - list_price) + no_variant context extra. Source: product_product.py:1350-1353. */
export function getVariantAttributesExtraPrice(
  lstPrice: number,
  listPrice: number,
  noVariantAttributesPriceExtra = 0,
): number {
  return lstPrice - listPrice + noVariantAttributesPriceExtra;
}

export interface PriceComputeInput {
  /** Odoo price_type: 'list_price', 'standard_price' or another product field. */
  readonly priceType: string;
  /** The field value, as read from the record. */
  readonly price: number;
  /** Whether the template has at least one variant (template method only). */
  readonly hasVariants?: boolean;
  /** First variant's standard price, used by the template method only. */
  readonly firstVariantStandardPrice?: number;
  /** Template _get_attributes_extra_price() for list_price. */
  readonly attributesExtraPrice?: number;
  /** Product unit and requested unit; Odoo uom_id._compute_price(price, uom). */
  readonly uom?: { readonly from: UnitOfMeasure; readonly to: UnitOfMeasure } | null;
  /**
   * Odoo price_currency._convert(...). Passed in so the function stays pure:
   * the caller resolves currencies, rates, company and date.
   */
  readonly convertCurrency?: ((amount: number) => number) | null;
}

/**
 * _price_compute, shared shape of product.template and product.product.
 * Sources: product_template.py:1072-1102, product_product.py:1355-1384.
 * The template's variant fallback for standard_price exists only on the
 * template method; variant callers leave hasVariants false.
 */
export function priceCompute(input: PriceComputeInput): number {
  let price = orDefault(input.price, 0);
  if (input.priceType === 'standard_price') {
    if (isFalsy(price) && input.hasVariants) {
      price = input.firstVariantStandardPrice ?? 0;
    }
  } else if (input.priceType === 'list_price') {
    price += input.attributesExtraPrice ?? 0;
  }
  if (input.uom) price = computePrice(price, input.uom.from, input.uom.to);
  if (input.convertCurrency) price = input.convertCurrency(price);
  return price;
}

export interface PricelistRuleFields {
  /** Odoo compute_price: 'fixed', 'discount', 'markup' or another value. */
  readonly computePrice?: string | null;
  readonly fixedPrice?: number;
  readonly priceDiscount?: number;
  readonly priceRound?: number;
  readonly priceSurcharge?: number;
  readonly priceMinMargin?: number;
  readonly priceMaxMargin?: number;
}

export interface PricelistPriceContext {
  /** _compute_base_price result, already in the pricelist currency. */
  readonly basePrice: number;
  /**
   * Fixed branch only: the variant/no-variant extra price, already converted
   * to the target UoM and currency.
   */
  readonly extraPrice?: number;
}

/** _is_discount_rule: a discount rule that lowers the price. Source: product_pricelist_item.py:483-487. */
export function isDiscountRule(rule: PricelistRuleFields): boolean {
  return rule.computePrice === 'discount' && (rule.priceDiscount ?? 0) > 0;
}

/**
 * The arithmetic of _compute_price after the ORM resolution steps.
 * Source: product_pricelist_item.py:546-606.
 *
 * The caller resolves the rule's product/quantity/UoM, converts fixed,
 * surcharge and margin amounts to the target UoM, converts currencies and
 * computes the base price (_compute_base_price, :608-644). This function then
 * repeats Odoo's branches and float operation order.
 */
export function computePricelistItemPrice(
  rule: PricelistRuleFields,
  context: PricelistPriceContext,
): number {
  if (rule.computePrice === 'fixed') {
    // :567-583: price = fixed in target uom + converted extra price.
    return (rule.fixedPrice ?? 0) + (context.extraPrice ?? 0);
  }
  const basePrice = context.basePrice;
  if (rule.computePrice === 'discount' || rule.computePrice === 'markup') {
    // :587-604.
    let price = basePrice - basePrice * ((rule.priceDiscount ?? 0) / 100);
    if (rule.priceRound) price = floatRound(price, { precisionRounding: rule.priceRound });
    if (rule.priceSurcharge) price += rule.priceSurcharge;
    if (rule.priceMinMargin) price = Math.max(price, basePrice + rule.priceMinMargin);
    if (rule.priceMaxMargin) price = Math.min(price, basePrice + rule.priceMaxMargin);
    return price;
  }
  // :605-606: empty self or extended logic.
  return basePrice;
}
