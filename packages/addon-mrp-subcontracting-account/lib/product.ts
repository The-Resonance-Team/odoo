// Pure ports of Odoo 20 mrp_subcontracting_account product BoM-cost bridge.
// Source: odoo-old/addons/mrp_subcontracting_account/models/product_product.py
//   _compute_bom_price :8-16
//
// Products, UoMs, BoMs and sellers are plain values; recordsets, ORM fields,
// currency conversion and seller selection stay with the caller.

import { computePrice } from '@odoo/addon-uom';

import type { UnitOfMeasure } from '@odoo/addon-uom';

/**
 * A seller as resolved by the caller's _select_seller, expressed in the
 * company currency. currency_id._convert and the seller lookup are the
 * caller's responsibility.
 */
export interface SubcontractSeller {
  /** seller_info['price'] already converted to the company currency. */
  readonly price: number;
  /** seller_info['uom_id']. */
  readonly uom: UnitOfMeasure;
}

/**
 * _compute_bom_price (product_product.py:8-16): the mrp_account base price is
 * kept, and when the BoM is a subcontract BoM with a resolved seller, the
 * seller price (converted to the product UoM) is added per unit. A missing
 * seller or a non-subcontract BoM leaves the base price untouched.
 */
export function computeSubcontractBomPrice(input: {
  readonly basePrice: number;
  readonly bomType: string | null;
  readonly seller: SubcontractSeller | null;
  readonly selfUom: UnitOfMeasure;
}): number {
  let price = input.basePrice;
  if (input.bomType === 'subcontract' && input.seller !== null) {
    price += computePrice(input.seller.price, input.seller.uom, input.selfUom);
  }
  return price;
}

/**
 * The per-unit seller addition alone, for callers that already hold the base
 * price separately. Returns 0 when there is no subcontract seller.
 */
export function computeSubcontractSellerPriceAddition(input: {
  readonly bomType: string | null;
  readonly seller: SubcontractSeller | null;
  readonly selfUom: UnitOfMeasure;
}): number {
  if (input.bomType !== 'subcontract' || input.seller === null) return 0;
  return computePrice(input.seller.price, input.seller.uom, input.selfUom);
}
