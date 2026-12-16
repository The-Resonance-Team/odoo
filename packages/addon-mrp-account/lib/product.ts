// Pure ports of Odoo 20 product BoM-cost and valuation bridges in mrp_account.
// Source: odoo-old/addons/mrp_account/models/product.py.
// Products, UoMs and BoM lines are plain values; writes stay in the caller.

import { computePrice, computeQuantity, floatRound } from '@odoo/addon-uom';

import type { UnitOfMeasure } from '@odoo/addon-uom';
import type { ValuationMode } from '@odoo/addon-stock-account';

export interface ProductionAccountInput {
  readonly hasCategory: boolean;
  /** categ_id.property_stock_account_production_cost_id. */
  readonly categoryProductionAccountId: bigint | null;
  readonly valuation: ValuationMode;
  /** The product.category field's company-dependent fallback. */
  readonly companyDefaultProductionAccountId: bigint | null;
}

/**
 * _get_product_accounts (product.py:10-26): a category production account
 * wins even when empty; without a category, only a real-time product uses
 * the company default. null is Odoo's empty account recordset.
 */
export function selectProductionAccount(input: ProductionAccountInput): bigint | null {
  if (input.hasCategory) return input.categoryProductionAccountId;
  if (input.valuation === 'real_time') return input.companyDefaultProductionAccountId;
  return null;
}

export interface BomCostTemplate {
  readonly id: bigint;
  readonly productVariantCount: number;
  readonly bomCount: number;
}

/**
 * action_bom_cost / button_bom_cost (product.py:28-36): only a template with
 * one variant and at least one BoM is recomputed, on its variant.
 */
export function selectTemplatesForBomCost(templates: readonly BomCostTemplate[]): bigint[] {
  return templates
    .filter((template) => template.productVariantCount === 1 && template.bomCount > 0)
    .map((template) => template.id);
}

export interface StandardPriceFromBomInput {
  /** _compute_bom_price of the BoM found for the product, or null. */
  readonly bomPrice: number | null;
  /** _compute_bom_price of the byproduct BoM, or null when none was found. */
  readonly byproductBomPrice: number | null;
}

/**
 * _set_price_from_bom (product.py:51-61): the product BoM price wins; the
 * byproduct BoM price is only written when truthy. null means no write.
 */
export function computeStandardPriceFromBom(input: StandardPriceFromBomInput): number | null {
  if (input.bomPrice !== null) return input.bomPrice;
  if (input.byproductBomPrice) return input.byproductBomPrice;
  return null;
}

export interface BomOperation {
  /** opt._skip_operation_line(self). */
  readonly skipped: boolean;
  /** opt.cost. */
  readonly cost: number;
}

export interface BomComponentLine {
  /** line._skip_bom_line(self). */
  readonly skipped: boolean;
  readonly childBomId: bigint | null;
  readonly productStandardPrice: number;
  readonly productUom: UnitOfMeasure;
  readonly lineUom: UnitOfMeasure;
  readonly productQty: number;
}

export interface BomByproductLine {
  readonly productId: bigint;
  readonly costShare: number;
  readonly productQty: number;
  readonly uom: UnitOfMeasure;
}

export interface BomPriceInput {
  readonly bom: {
    readonly productQty: number;
    readonly type: string;
    readonly extraCost: number;
    readonly uom: UnitOfMeasure;
  } | null;
  readonly selfProductId: bigint;
  readonly selfUom: UnitOfMeasure;
  readonly operations: readonly BomOperation[];
  readonly lines: readonly BomComponentLine[];
  readonly byproducts: readonly BomByproductLine[];
  readonly bomsToRecompute: ReadonlySet<bigint>;
  readonly byproductBom: boolean;
  /** line.product_id._compute_bom_price(line.child_bom_id, ...). */
  readonly computeChildBomPrice?: (childBomId: bigint) => number;
}

/**
 * _get_bom_components_price (product.py:63-103): the BoM cost is the extra
 * cost per unit, operation costs and component prices, minus the byproduct
 * cost shares, expressed per BoM unit in the product UoM. A byproduct BoM
 * returns the byproduct's share of the total instead.
 */
export function computeBomComponentsPrice(input: BomPriceInput): number {
  if (input.bom === null) return 0;
  const bom = input.bom;
  let total = bom.type === 'normal' ? bom.extraCost * bom.productQty : 0;
  for (const operation of input.operations) {
    if (operation.skipped) continue;
    total += operation.cost;
  }
  for (const line of input.lines) {
    if (line.skipped) continue;
    if (line.childBomId !== null && input.bomsToRecompute.has(line.childBomId)) {
      const childTotal = input.computeChildBomPrice?.(line.childBomId) ?? 0;
      total += computePrice(childTotal, line.productUom, line.lineUom) * line.productQty;
    } else {
      total +=
        computePrice(line.productStandardPrice, line.productUom, line.lineUom) * line.productQty;
    }
  }
  if (input.byproductBom) {
    const byproductLines = input.byproducts.filter(
      (line) => line.productId === input.selfProductId && line.costShare !== 0,
    );
    let productUomQty = 0;
    for (const line of byproductLines) {
      productUomQty += computeQuantity(line.uom, line.productQty, input.selfUom, { round: false });
    }
    const costShare = byproductLines.reduce((sum, line) => sum + line.costShare, 0);
    if (costShare && productUomQty) return (total * costShare) / 100 / productUomQty;
    return 0;
  }
  const byproductCostShare = input.byproducts.reduce((sum, line) => sum + line.costShare, 0);
  if (byproductCostShare) {
    total *= floatRound(1 - byproductCostShare / 100, { precisionRounding: 0.0001 });
  }
  if (bom.productQty === 0) throw new Error('division by zero: BoM product quantity is zero');
  return computePrice(total / bom.productQty, bom.uom, input.selfUom);
}

/** _compute_bom_price (product.py:105-106) delegates to the component price. */
export const computeBomPrice = computeBomComponentsPrice;

export interface KitProductRef {
  readonly id: bigint;
  readonly isKit: boolean;
}

export interface KitProductValuation {
  readonly productId: bigint;
  readonly totalValue: number;
  readonly avgCost: number;
}

export interface KitValuationSplit {
  readonly nonKitProductIds: readonly bigint[];
  readonly kitValuations: readonly KitProductValuation[];
}

/**
 * _compute_value (product.py:108-119): kit products are excluded from the
 * valuation computes and zeroed; every other product is valued normally.
 */
export function splitKitProductValuation(products: readonly KitProductRef[]): KitValuationSplit {
  return {
    nonKitProductIds: products.filter((product) => !product.isKit).map((product) => product.id),
    kitValuations: products
      .filter((product) => product.isKit)
      .map((product) => ({ productId: product.id, totalValue: 0, avgCost: 0 })),
  };
}
