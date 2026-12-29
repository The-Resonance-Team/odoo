// Pure ports of Odoo 20 report.mrp.report_mo_overview bridges in
// mrp_subcontracting_purchase. Source:
// odoo-old/addons/mrp_subcontracting_purchase/report/mrp_report_mo_overview.py
//   _get_subcontracted_bom         :9-14
//   _calculate_po_price            :16-24
//   _get_seller_resupply_data      :26-33
// _bom_subcontract_find (a sudo ORM search) and
// product_id._get_bom_components_price(bom) (ported in addon-mrp-account's
// computeBomComponentsPrice) are caller-resolved.

import { computeQuantity } from '@odoo/addon-uom';

import type { UnitOfMeasure } from '@odoo/addon-uom';

function addComponentsCost(
  base: number,
  hasSubcontractedBom: boolean,
  bomComponentsPrice: number,
  quantity: number,
): number {
  return hasSubcontractedBom ? base + bomComponentsPrice * quantity : base;
}

/**
 * _calculate_po_price (:16-24): a subcontracted product's PO price includes the
 * BoM component cost per unit for the requested quantity.
 */
export function calculateSubcontractedPoPrice(input: {
  /** super()._calculate_po_price(po_line, quantity). */
  readonly superPrice: number;
  readonly hasSubcontractedBom: boolean;
  /** po_line.product_id._get_bom_components_price(bom). */
  readonly bomComponentsPrice: number;
  readonly quantity: number;
}): number {
  return addComponentsCost(
    input.superPrice,
    input.hasSubcontractedBom,
    input.bomComponentsPrice,
    input.quantity,
  );
}

/**
 * _get_seller_resupply_data (:26-33): a subcontracted product's seller resupply
 * cost includes the BoM component cost for the quantity converted into the
 * seller UoM.
 */
export function computeSubcontractedSellerResupplyCost(input: {
  /** super()._get_seller_resupply_data(...)['cost']. */
  readonly superCost: number;
  readonly hasSubcontractedBom: boolean;
  /** product._get_bom_components_price(bom). */
  readonly bomComponentsPrice: number;
  /** The requested quantity in the product UoM. */
  readonly quantity: number;
  /** uom_id (the UoM passed to super). */
  readonly productUom: UnitOfMeasure;
  /** seller_info['uom_id']. */
  readonly sellerUom: UnitOfMeasure;
  /** decimal.precision('Product Unit') digits. */
  readonly uomDigits: number;
}): number {
  const sellerQty = computeQuantity(input.productUom, input.quantity, input.sellerUom, {
    digits: input.uomDigits,
  });
  return addComponentsCost(
    input.superCost,
    input.hasSubcontractedBom,
    input.bomComponentsPrice,
    sellerQty,
  );
}
