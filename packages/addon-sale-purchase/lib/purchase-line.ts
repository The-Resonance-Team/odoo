// sale.order.line -> purchase.order.line value helpers (odoo-old/addons/
// sale_purchase/models/sale_order_line.py):
//   _purchase_get_date_order          :114-117
//   _purchase_service_get_price_unit_and_taxes :143-156
//   _purchase_service_get_product_description :158-164
//   _purchase_service_prepare_line_values :166-212
//
// Records, searches and writes stay in the caller. UoM arithmetic is
// addon-uom's computeQuantity, tax mapping addon-purchase's
// computePurchaseLineTaxIds.

import { computePurchaseLineTaxIds } from '@odoo/addon-purchase';
import { computeQuantity } from '@odoo/addon-uom';

import type { UnitOfMeasure } from '@odoo/addon-uom';
import type { FiscalPositionInput, MappedTaxInput } from '@odoo/pkg-tax/fiscal-position';
import type { OpaqueId } from '@odoo/pkg-tax';

function shiftOdooDateTime(value: string, days: number): string {
  const parsed = Date.parse(`${value.replace(' ', 'T')}Z`);
  if (Number.isNaN(parsed)) throw new Error(`invalid Odoo datetime: ${value}`);
  const shifted = new Date(parsed + days * 86_400_000);
  return shifted.toISOString().slice(0, 19).replace('T', ' ');
}

export interface PurchaseDateOrderInput {
  /** order_id.commitment_date; null is Odoo False. */
  readonly commitmentDate: string | null;
  /** fields.Datetime.now() when there is no commitment date. */
  readonly now: string;
  /** seller delay in days (int() truncates it). */
  readonly delayDays: number;
}

/**
 * _purchase_get_date_order (:114-117): the purchase order date is the sale
 * commitment date (or now) minus the supplier delay. Naive Odoo datetimes are
 * UTC.
 */
export function computePurchaseDateOrder(input: PurchaseDateOrderInput): string {
  return shiftOdooDateTime(input.commitmentDate ?? input.now, -Math.trunc(input.delayDays));
}

export interface PurchaseLineDatePlannedInput {
  /** purchase_order.date_order. */
  readonly dateOrder: string;
  readonly delayDays: number;
}

/** _purchase_service_prepare_line_values date_planned (:166-212): the order date plus the supplier delay. */
export function computePurchaseLineDatePlanned(input: PurchaseLineDatePlannedInput): string {
  return shiftOdooDateTime(input.dateOrder, Math.trunc(input.delayDays));
}

export interface PurchaseLineQuantityInput {
  readonly productUomQty: number;
  /** quantity forced by an increase, expressed in the sale line UoM; null when absent. */
  readonly forcedQuantity: number | null;
  readonly saleUom: UnitOfMeasure | null;
  readonly productUom: UnitOfMeasure | null;
  readonly sellerUom: UnitOfMeasure | null;
  readonly precisionDigits: number;
}

/**
 * _purchase_service_prepare_line_values quantity (:166-189): the ordered quantity
 * converted from the sale UoM to the product UoM, then to the seller UoM when
 * it differs. A falsy forced quantity keeps the sale quantity (Python truth).
 */
export function computePurchaseLineQuantity(input: PurchaseLineQuantityInput): number {
  const productQuantity = input.forcedQuantity ? input.forcedQuantity : input.productUomQty;
  let purchaseQtyUom = computeQuantity(input.saleUom, productQuantity, input.productUom, {
    digits: input.precisionDigits,
  });
  if (input.sellerUom && input.productUom?.id !== input.sellerUom.id) {
    purchaseQtyUom = computeQuantity(input.productUom, purchaseQtyUom, input.sellerUom, {
      digits: input.precisionDigits,
    });
  }
  return purchaseQtyUom;
}

export interface PurchaseServiceSeller {
  readonly price: number;
  readonly currencyId: bigint;
  readonly uomId: bigint;
  readonly delay: number;
  readonly discount: number;
  readonly partnerId: bigint;
}

export interface PurchaseServicePriceAndTaxesInput {
  readonly seller: PurchaseServiceSeller | null;
  readonly purchaseCurrencyId: bigint | null;
  /** account.tax._fix_tax_included_price_company(...); identity when absent. */
  readonly fixTaxIncludedPrice?: ((price: number) => number) | null;
  /** seller currency to purchase currency conversion; identity when absent. */
  readonly convertCurrency?: ((price: number) => number) | null;
  /** product.supplier_taxes_id filtered to the purchase company's parents. */
  readonly supplierTaxIds: readonly OpaqueId[];
  readonly fiscalPosition?: Pick<FiscalPositionInput, 'id' | 'taxMap'> | null;
  readonly taxes?: readonly MappedTaxInput[];
}

export interface PurchaseServicePriceAndTaxes {
  readonly priceUnit: number;
  readonly taxIds: readonly OpaqueId[];
}

/**
 * _purchase_service_get_price_unit_and_taxes (:143-156): without a seller the
 * price is zero; otherwise the tax-included fix runs, then the currency
 * conversion when the seller currency differs from the purchase order's. The
 * taxes are the supplier taxes mapped by the fiscal position
 * (addon-purchase's computePurchaseLineTaxIds, its _compute_tax_id port).
 */
export function computePurchaseServicePriceAndTaxes(
  input: PurchaseServicePriceAndTaxesInput,
): PurchaseServicePriceAndTaxes {
  const taxIds = computePurchaseLineTaxIds({
    productTaxIds: input.supplierTaxIds,
    fiscalPosition: input.fiscalPosition,
    taxes: input.taxes,
  });

  if (input.seller === null) {
    return { priceUnit: 0, taxIds };
  }
  const fixed = (input.fixTaxIncludedPrice ?? ((price: number) => price))(input.seller.price);
  const priceUnit =
    input.purchaseCurrencyId !== null && input.seller.currencyId !== input.purchaseCurrencyId
      ? (input.convertCurrency ?? ((price: number) => price))(fixed)
      : fixed;
  return { priceUnit, taxIds };
}

export interface SaleLinePurchaseDescriptionInput {
  /** product_id.description_purchase in the purchase order partner language; null is empty. */
  readonly purchaseDescription: string | null;
  /** _get_sale_order_line_multiline_description_variants() result. */
  readonly variantDescription: string | null;
}

/**
 * _purchase_service_get_product_description (:158-164) and its use in the line
 * values (:194-196): the purchase description, then the sale line variant
 * description appended.
 */
export function computePurchaseLineDescription(input: SaleLinePurchaseDescriptionInput): string {
  let name = input.purchaseDescription ?? '';
  const lineDescription = input.variantDescription ?? '';
  if (lineDescription) name += lineDescription;
  return name;
}
