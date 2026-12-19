// Pure ports of delivery.carrier pricing, margins and price rules.
// Source: odoo-old/addons/delivery/models/delivery_carrier.py (pinned
// 67611077d3ee):
//   _apply_margins              :387-400
//   _get_conversion_currencies  :550-559
//   _compute_currency          :561-565
//   _get_price_available       :567-594
//   _get_price_dict            :596-608
//   _get_price_from_picking    :610-623
// Currency records and recordset writes are the caller's.

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

/** _apply_margins (:387-400): fixed carriers ignore margins; others add a percentage and a fixed amount. */
export function applyCarrierMargins(input: {
  readonly deliveryType: string | false | null | undefined;
  readonly price: number;
  readonly margin: number;
  readonly fixedMargin: number;
  /** fixed_margin converted to the sale currency; only read when not fixed. */
  readonly fixedMarginInSaleCurrency?: number;
}): number {
  if (input.deliveryType === 'fixed') return input.price;
  const fixedMargin = input.fixedMarginInSaleCurrency ?? input.fixedMargin;
  return input.price * (1.0 + input.margin) + fixedMargin;
}

/** Converts an amount between the company and the order currency. */
export type ConvertCurrency = (
  amount: number,
  fromCurrencyId: bigint,
  toCurrencyId: bigint,
) => number;

/**
 * _get_conversion_currencies (:550-559) and _compute_currency (:561-565):
 * company_to_pricelist converts from the company to the order currency,
 * pricelist_to_company the other way; equal currencies are the identity.
 * The rate lookup itself is the caller's (pkg-currency).
 */
export function convertCarrierCurrency(input: {
  readonly price: number;
  readonly companyCurrencyId: bigint;
  readonly orderCurrencyId: bigint;
  readonly conversion: 'company_to_pricelist' | 'pricelist_to_company';
  readonly convert: ConvertCurrency;
}): number {
  const companyToPricelist = input.conversion === 'company_to_pricelist';
  const fromCurrencyId = companyToPricelist ? input.companyCurrencyId : input.orderCurrencyId;
  const toCurrencyId = companyToPricelist ? input.orderCurrencyId : input.companyCurrencyId;
  if (fromCurrencyId === toCurrencyId) return input.price;
  return input.convert(input.price, fromCurrencyId, toCurrencyId);
}

export interface DeliveryPriceDict {
  readonly price: number;
  readonly volume: number;
  readonly weight: number;
  readonly wv: number;
  readonly quantity: number;
}

/** _get_price_dict (:596-608): wv falls back to volume * weight when unset. */
export function computePriceDict(input: {
  readonly total: number;
  readonly weight: number;
  readonly volume: number;
  readonly quantity: number;
  readonly wv?: number;
}): DeliveryPriceDict {
  const wv = input.wv ?? 0;
  return {
    price: input.total,
    volume: input.volume,
    weight: input.weight,
    wv: wv === 0 ? input.volume * input.weight : wv,
    quantity: input.quantity,
  };
}

/** One delivery.price.rule, with its recordset order (sequence, list_price, id) preserved by the caller. */
export interface DeliveryPriceRule {
  readonly variable: keyof DeliveryPriceDict;
  readonly operator: string;
  readonly maxValue: number;
  readonly listBasePrice: number;
  readonly listPrice: number;
  readonly variableFactor: keyof DeliveryPriceDict;
}

/** The comparison of expr_eval(variable + operator + str(max_value)) (:615). */
export function comparePriceRule(
  variableValue: number,
  operator: string,
  maxValue: number,
): boolean {
  switch (operator) {
    case '==':
      return variableValue === maxValue;
    case '<=':
      return variableValue <= maxValue;
    case '<':
      return variableValue < maxValue;
    case '>=':
      return variableValue >= maxValue;
    case '>':
      return variableValue > maxValue;
    default:
      throw new Error(`Unsupported delivery price rule operator: ${operator}`);
  }
}

/**
 * _get_price_from_picking (:610-623): the first matching rule prices the
 * order; no match raises Odoo's UserError text.
 */
export function computePriceFromRules(
  rules: readonly DeliveryPriceRule[],
  priceDict: DeliveryPriceDict,
): number {
  for (const rule of rules) {
    if (comparePriceRule(priceDict[rule.variable], rule.operator, rule.maxValue)) {
      return rule.listBasePrice + rule.listPrice * priceDict[rule.variableFactor];
    }
  }
  throw new Error('Not available for current order');
}

/** One order line as _get_price_available reads it. */
export interface DeliveryPriceLine {
  readonly state?: string | null;
  readonly hasProduct: boolean;
  readonly isDelivery: boolean;
  readonly productType?: string | null;
  readonly productWeight?: number | null;
  readonly productVolume?: number | null;
  /** line.product_uom_id, resolved. */
  readonly lineUnit: UnitOfMeasure | null;
  /** line.product_id.uom_id, resolved. */
  readonly productUnit: UnitOfMeasure | null;
  readonly productUomQty: number;
  /** The 'Product Unit' decimal precision. */
  readonly uomDigits: number;
}

/**
 * _get_price_available (:567-594): sum the weight, volume and quantity of the
 * shippable lines, convert the order total to the company currency, then pick
 * the price rule. The context weight wins over the stored shipping weight,
 * which wins over the computed one.
 */
export function computePriceAvailable(input: {
  readonly lines: readonly DeliveryPriceLine[];
  readonly amountTotalWithoutDelivery: number;
  readonly shippingWeight: number;
  /** context order_weight. */
  readonly orderWeight?: number | null;
  readonly companyCurrencyId: bigint;
  readonly orderCurrencyId: bigint;
  readonly convert: ConvertCurrency;
  readonly rules: readonly DeliveryPriceRule[];
}): number {
  let weight = 0;
  let volume = 0;
  let quantity = 0;
  let wv = 0;
  for (const line of input.lines) {
    if (line.state === 'cancel') continue;
    if (!line.hasProduct || line.isDelivery) continue;
    if (line.productType === 'service' || line.productType === 'combo') continue;
    const qty = computeQuantity(line.lineUnit, line.productUomQty, line.productUnit, {
      digits: line.uomDigits,
    });
    weight += (line.productWeight ?? 0) * qty;
    volume += (line.productVolume ?? 0) * qty;
    wv += (line.productWeight ?? 0) * (line.productVolume ?? 0) * qty;
    quantity += qty;
  }
  const total = convertCarrierCurrency({
    price: input.amountTotalWithoutDelivery,
    companyCurrencyId: input.companyCurrencyId,
    orderCurrencyId: input.orderCurrencyId,
    conversion: 'pricelist_to_company',
    convert: input.convert,
  });
  const orderWeight = input.orderWeight ?? 0;
  const shippingWeight = input.shippingWeight ?? 0;
  const selectedWeight =
    orderWeight !== 0 ? orderWeight : shippingWeight !== 0 ? shippingWeight : weight;
  return computePriceFromRules(
    input.rules,
    computePriceDict({ total, weight: selectedWeight, volume, quantity, wv }),
  );
}
