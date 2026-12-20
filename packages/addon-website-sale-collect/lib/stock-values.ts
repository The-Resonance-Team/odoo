// Stock values of the Click & Collect widget
// (website_sale_collect/utils.py:4-55).

import { computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

/** A UoM with its display name; `addon-uom` carries only the conversion data. */
export interface StockUnitOfMeasure extends UnitOfMeasure {
  readonly name: string;
}

/** The product fields read by `format_product_stock_values` (utils.py:4-37). */
export interface StockProduct {
  readonly isProductVariant: boolean;
  readonly uom: StockUnitOfMeasure;
  readonly showAvailability: boolean;
  readonly availableThreshold: number;
  readonly allowOutOfStockOrder: boolean;
}

/** The optional arguments of `format_product_stock_values` (utils.py:4-37). */
export interface StockValuesOptions {
  /** Display UoM; defaults to the product's (utils.py:14). */
  readonly uom?: StockUnitOfMeasure | null;
  /** Free quantity; when null it is resolved with `getFreeQty` (utils.py:15-16). */
  readonly freeQty?: number | null;
  /** Quantity already in the cart, subtracted from the free quantity (utils.py:17-18). */
  readonly cartQty?: number | null;
  /** Resolves the product's free quantity for the requested warehouse (utils.py:16). */
  readonly getFreeQty?: () => number;
  /** Already-resolved 'Product Unit' decimal precision, needed for rounding. */
  readonly digits: number;
}

/** The formatted stock values (utils.py:24-32). */
export interface ProductStockValues {
  in_stock: boolean;
  uom_name: string;
  show_quantity: boolean;
  quantity: number;
}

/**
 * `format_product_stock_values` (utils.py:4-37): formats one product for the
 * location selector.
 *
 * Only variants get values. The free quantity defaults to `getFreeQty`, the
 * cart quantity is subtracted when given, and the result is converted to the
 * display UoM rounded DOWN then truncated to an integer (utils.py:19-22).
 * `show_quantity` compares the threshold with the unconverted free quantity
 * (utils.py:26-28), and `in_stock` also honours continue-selling
 * (utils.py:30).
 */
export function formatProductStockValues(
  product: StockProduct,
  options: StockValuesOptions,
): ProductStockValues | Record<string, never> {
  if (!product.isProductVariant) {
    return {};
  }

  const uom = options.uom ?? product.uom;
  let freeQty = options.freeQty;
  if (freeQty == null) {
    if (!options.getFreeQty) {
      throw new Error('getFreeQty is required when freeQty is not given');
    }
    freeQty = options.getFreeQty();
  }
  if (options.cartQty != null) {
    freeQty -= options.cartQty || 0;
  }
  const freeQtyInUom = Math.max(
    Math.trunc(
      computeQuantity(product.uom, freeQty, uom, {
        digits: options.digits,
        roundingMethod: 'DOWN',
      }),
    ),
    0,
  );

  const inStock = freeQtyInUom > 0;
  const showQuantity = product.showAvailability && inStock && product.availableThreshold >= freeQty;
  return {
    in_stock: inStock || product.allowOutOfStockOrder,
    uom_name: uom.name,
    show_quantity: showQuantity,
    quantity: freeQtyInUom,
  };
}

/** Delivery method fields exposed to the widget (utils.py:40-55). */
export interface CacDeliveryMethod {
  readonly id: number;
  readonly name: string;
  readonly deliveryType: string;
}

/** The widget values of one delivery method (utils.py:51-56). */
export interface CacWidgetData<TStock> {
  stock_data: TStock;
  dm_id: number;
  dm_name: string;
  dm_type: string;
  estimated_date: string;
}

/**
 * `prepare_cac_widget_data` (utils.py:40-55): wraps a delivery method's stock
 * data; a missing estimated date becomes the empty string.
 */
export function prepareCacWidgetData<TStock>(
  deliveryMethod: CacDeliveryMethod,
  stockData: TStock,
  estimatedDate: string | null | undefined,
): CacWidgetData<TStock> {
  return {
    stock_data: stockData,
    dm_id: deliveryMethod.id,
    dm_name: deliveryMethod.name,
    dm_type: deliveryMethod.deliveryType,
    estimated_date: estimatedDate || '',
  };
}
