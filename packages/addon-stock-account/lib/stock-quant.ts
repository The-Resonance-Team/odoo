// Pure ports of Odoo 20 stock.quant valuation computes.
// Sources: odoo-old/addons/stock_account/models/stock_quant.py
//   _compute_cost_method            :27-36
//   _should_exclude_for_valuation   :38-45
//   _compute_value                  :47-65
//
// The functions take plain values: no recordset, ORM cache, database or
// access. UoM rounding helpers come from @odoo/addon-uom.

import { isZeroProductUnit, type UnitOfMeasure } from '@odoo/addon-uom';

import type { CostMethod } from './types';

export interface QuantCostMethodInput {
  /** product_categ_id.with_company(company_id).property_cost_method, or false. */
  readonly categoryCostMethod?: CostMethod | false;
  /** company_id.cost_method, or the current company's cost_method. */
  readonly companyCostMethod: CostMethod;
}

/**
 * _compute_cost_method (stock_quant.py:27-36): the product category's cost
 * method wins when set, otherwise the quant company's method applies.
 */
export function computeCostMethod(input: QuantCostMethodInput): CostMethod {
  return input.categoryCostMethod || input.companyCostMethod;
}

export interface OwnerExclusionInput {
  /** stock.quant.owner_id (or stock.move.line.owner_id). */
  readonly ownerId: bigint | null;
  /** company_id.partner_id. */
  readonly companyPartnerId: bigint;
}

/**
 * _should_exclude_for_valuation (stock_quant.py:38-45): stock owned by a
 * third party is consigned and stays out of the company valuation. Stock
 * owned by the company's own partner is not excluded.
 */
export function shouldExcludeOwnerFromValuation(input: OwnerExclusionInput): boolean {
  return input.ownerId !== null && input.ownerId !== input.companyPartnerId;
}

export interface QuantValueInput {
  /** Whether stock.quant.location_id is set. */
  readonly hasLocation: boolean;
  /** Whether stock.quant.product_id is set. */
  readonly hasProduct: boolean;
  /** stock.location._should_be_valued(): company-owned internal/transit location. */
  readonly locationValued: boolean;
  /** _should_exclude_for_valuation() for the quant owner. */
  readonly excludedForValuation: boolean;
  /** stock.quant.quantity, in the product UoM. */
  readonly quantity: number;
  /** product_id.uom_id. */
  readonly uom: UnitOfMeasure;
  /** decimal.precision 'Product Unit' digits. */
  readonly digits: number;
  /** product_id.lot_valuated. */
  readonly lotValuated: boolean;
  /** lot_id.with_company(company).with_context(owners=...).product_qty (lot branch). */
  readonly lotQuantity?: number;
  /** lot_id.with_company(company).total_value (lot branch). */
  readonly lotValue?: number;
  /** product_id.with_company(company)._with_valuation_context().qty_available. */
  readonly productQuantity?: number;
  /** product_id.with_company(company).total_value. */
  readonly productValue?: number;
}

/**
 * _compute_value (stock_quant.py:47-65): the quant value is the quant
 * quantity times the valuation unit cost, prorated by the valued quantity.
 *
 * The valued quantity and total value come from the lot when the product is
 * lot-valuated, otherwise from the product in valuation context. Quants in
 * unvalued locations, consigned quants and zero quantities are worth 0. When
 * the valued quantity is zero the quant stays 0 (the compute's continue).
 */
export function computeQuantValue(input: QuantValueInput): number {
  if (
    !input.hasLocation ||
    !input.hasProduct ||
    !input.locationValued ||
    input.excludedForValuation ||
    isZeroProductUnit(input.quantity, input.digits)
  ) {
    return 0;
  }
  const quantity = input.lotValuated ? input.lotQuantity : input.productQuantity;
  const value = input.lotValuated ? input.lotValue : input.productValue;
  if (quantity === undefined || value === undefined) {
    throw new Error(
      'valued quantity and total value are required: resolve the lot or product valuation first',
    );
  }
  if (isZeroProductUnit(quantity, input.digits)) return 0;
  return (input.quantity * value) / quantity;
}
