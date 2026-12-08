// _compute_price_unit_and_date_planned_and_name
// (odoo-old/addons/purchase/models/purchase_order_line.py:555-610), _reset_price_unit
// (:612-618) and _compute_price_unit_discounted (:201-204).
//
// Only the price and discount part is ported. The same method also sets
// date_planned and name; those are gaps (see docs/diff/purchase-order.md).
//
// The seller record (_get_seller_info, product_supplierinfo.py:103-117) is an
// addon-product gap: the caller resolves it. The standard-price UoM conversion
// is addon-product's priceCompute; the tax-included fix, the currency
// conversion and the document-tax-mode adaptation are caller callbacks
// (account/product ORM logic not ported).

import { priceCompute } from '@odoo/addon-product';

import type { UnitOfMeasure } from '@odoo/addon-uom';
import type { OpaqueId } from '@odoo/pkg-tax';

export interface PurchaseSellerInfo {
  readonly discount?: number;
}

export interface PurchaseLinePriceUnitInput {
  /** line.product_id. */
  readonly productId: OpaqueId | null;
  /** line.invoice_lines is non-empty. */
  readonly hasInvoiceLines?: boolean;
  /** line.company_id is set. */
  readonly hasCompany?: boolean;
  /** context skip_uom_conversion. */
  readonly skipUomConversion?: boolean;
  /** line.technical_price_unit and line.price_unit before the compute. */
  readonly technicalPriceUnit: number;
  readonly priceUnit: number;
  /** line.discount before the compute. */
  readonly discount: number;
  /** line._get_seller_info(); null is Odoo's empty dict. */
  readonly seller?: PurchaseSellerInfo | null;
  /** line.uom_id == line._origin.uom_id. */
  readonly uomMatchesOrigin?: boolean;
  /** line.partner_id == line._origin.partner_id. */
  readonly partnerMatchesOrigin?: boolean;
  /** product_id._has_vendor_pricelist(partner, company) (an addon-product gap). */
  readonly hasVendorPricelist?: boolean;
  /** product_id.standard_price. */
  readonly productStandardPrice: number;
  /** product_id.uom_id. */
  readonly productUom?: UnitOfMeasure | null;
  /** po_line_uom = line.uom_id or product_id.uom_id. */
  readonly poLineUom?: UnitOfMeasure | null;
  /** product_id.cost_currency_id._convert(...); identity when absent. */
  readonly convertStandardPriceCurrency?: ((price: number) => number) | null;
  /** account.tax._fix_tax_included_price_company(...); identity when absent. */
  readonly fixStandardPriceTaxIncluded?: ((price: number) => number) | null;
  /** product_id._adapt_price_unit_to_document_tax_mode(...); identity when absent. */
  readonly adaptStandardPrice?: ((price: number) => number) | null;
  /**
   * The seller branch price, already prepared by the caller:
   * adapt(convert(fix(seller_info.uom_id._compute_price(seller_info.price, line.uom_id)))).
   */
  readonly sellerPriceUnit: number;
}

export interface PurchaseLinePriceUnitResult {
  readonly priceUnit: number;
  readonly technicalPriceUnit: number;
  readonly discount: number;
}

function identity(price: number): number {
  return price;
}

/**
 * _compute_price_unit_and_date_planned_and_name, price/discount part: skip
 * productless, billed, companyless, UoM-conversion and manually priced lines;
 * keep a manual price when no vendor pricelist applies; otherwise reset the
 * price to the standard price (no seller) or the seller price, and the
 * discount to 0 or the seller discount.
 */
export function computePurchaseLinePriceUnit(
  input: PurchaseLinePriceUnitInput,
): PurchaseLinePriceUnitResult {
  const unchanged: PurchaseLinePriceUnitResult = {
    priceUnit: input.priceUnit,
    technicalPriceUnit: input.technicalPriceUnit,
    discount: input.discount,
  };
  if (
    !input.productId ||
    input.hasInvoiceLines ||
    !input.hasCompany ||
    input.skipUomConversion ||
    input.technicalPriceUnit !== input.priceUnit
  ) {
    return unchanged;
  }

  if (!input.seller) {
    if (
      input.priceUnit &&
      input.uomMatchesOrigin &&
      input.partnerMatchesOrigin &&
      !input.hasVendorPricelist
    ) {
      return unchanged;
    }
    const uomPrice = priceCompute({
      priceType: 'standard_price',
      price: input.productStandardPrice,
      uom:
        input.productUom && input.poLineUom
          ? { from: input.productUom, to: input.poLineUom }
          : null,
    });
    const fixed = (input.fixStandardPriceTaxIncluded ?? identity)(uomPrice);
    const converted = (input.convertStandardPriceCurrency ?? identity)(fixed);
    const price = (input.adaptStandardPrice ?? identity)(converted);
    return { priceUnit: price, technicalPriceUnit: price, discount: 0 };
  }

  return {
    priceUnit: input.sellerPriceUnit,
    technicalPriceUnit: input.sellerPriceUnit,
    discount: input.seller.discount || 0,
  };
}

/** _compute_price_unit_discounted: price_unit * (1 - discount / 100). */
export function computePurchaseLinePriceUnitDiscounted(
  priceUnit: number,
  discount: number,
): number {
  return priceUnit * (1 - discount / 100);
}
