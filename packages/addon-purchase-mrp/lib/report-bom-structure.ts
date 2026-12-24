// Pure ports of the Odoo 20 purchase_mrp extensions of the BoM structure
// report. Source: odoo-old/addons/purchase_mrp/report/mrp_report_bom_structure.py.
// Rules, sellers and route info are plain values; _select_seller and the
// parent BoM context are resolved by the caller.

import { compareProductUnit, computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

export interface RouteRule {
  /** stock.rule.action ('buy', 'manufacture', ...). */
  readonly action: string;
  /** stock.rule.route_id.display_name. */
  readonly routeDisplayName: string;
}

/** The subset of product._select_seller's result the report reads. */
export interface SellerInfo {
  /** sellerinfo.uom_id. */
  readonly uom: UnitOfMeasure;
  /** sellerinfo.partner_id.display_name. */
  readonly partnerDisplayName: string;
  /** sellerinfo.delay. */
  readonly delay: number;
  /** sellerinfo.min_qty. */
  readonly minQty: number;
  /** sellerinfo.id. */
  readonly supplierinfoId: bigint;
}

export interface BuyRouteInfo {
  readonly routeType: 'buy';
  readonly routeName: string;
  readonly routeDetail: string;
  readonly leadTime: number;
  readonly supplierDelay: number;
  readonly supplierinfoId: bigint;
  readonly routeAlert: boolean;
  readonly qtyChecked: number;
}

export interface BuyRouteInfoInput {
  readonly rules: readonly RouteRule[];
  /** rules_delay. */
  readonly rulesDelay: number;
  /** product.seller_ids is non-empty. */
  readonly hasSellerIds: boolean;
  /** product._select_seller(quantity=quantity, uom_id=product.uom_id). */
  readonly sellerInfo: SellerInfo | null;
  /** product._select_seller(quantity=None, uom_id=product.uom_id). */
  readonly fallbackSellerInfo: SellerInfo | null;
  /**
   * parent_bom.company_id.days_to_purchase when both a parent BoM and its
   * company exist, otherwise null (Odoo's 0 default).
   */
  readonly parentBomCompanyDaysToPurchase: number | null;
  readonly productUom: UnitOfMeasure;
  readonly quantity: number;
  readonly productUnitDigits: number;
}

/**
 * _format_route_info (mrp_report_bom_structure.py:11-34) for the buy route: a
 * seller (falling back to the no-quantity selection), the lead time including
 * the purchase days, and the minimum-quantity alert. Returns null when Odoo
 * keeps super()'s route info: not a buy route, or no seller at all.
 */
export function computeBuyRouteInfo(input: BuyRouteInfoInput): BuyRouteInfo | null {
  if (!isBuyRoute(input.rules, input.hasSellerIds)) return null;
  const buyRules = input.rules.filter((rule) => rule.action === 'buy');
  const firstBuyRule = buyRules[0];
  const sellerInfo = input.sellerInfo ?? input.fallbackSellerInfo;
  if (firstBuyRule === undefined || sellerInfo === null) return null;
  const purchaseLead = input.parentBomCompanyDaysToPurchase ?? 0;
  const qtySupplierUom = computeQuantity(input.productUom, input.quantity, sellerInfo.uom, {
    digits: input.productUnitDigits,
  });
  const delay = sellerInfo.delay + input.rulesDelay + purchaseLead;
  return {
    routeType: 'buy',
    routeName: firstBuyRule.routeDisplayName,
    routeDetail: sellerInfo.partnerDisplayName,
    leadTime: delay,
    supplierDelay: delay,
    supplierinfoId: sellerInfo.supplierinfoId,
    routeAlert: compareProductUnit(qtySupplierUom, sellerInfo.minQty, input.productUnitDigits) < 0,
    qtyChecked: input.quantity,
  };
}

/**
 * _is_buy_route (mrp_report_bom_structure.py:40-42): a buy rule exists and the
 * product has at least one seller.
 */
export function isBuyRoute(rules: readonly RouteRule[], hasSellerIds: boolean): boolean {
  return hasSellerIds && rules.some((rule) => rule.action === 'buy');
}

/**
 * _is_resupply_rules (mrp_report_bom_structure.py:36-38): super()'s decision,
 * or any buy rule.
 */
export function isResupplyRules(baseIsResupply: boolean, rules: readonly RouteRule[]): boolean {
  return baseIsResupply || rules.some((rule) => rule.action === 'buy');
}

export interface ResupplyAvailability {
  readonly state: string;
  readonly delay: number;
}

/**
 * _get_resupply_availability (mrp_report_bom_structure.py:44-48): a buy route
 * is expected after the seller delay; other routes keep super()'s tuple. Odoo
 * returns a (state, delay) tuple, modelled as an object.
 */
export function computeResupplyAvailability(
  routeInfo: { readonly routeType: string; readonly supplierDelay?: number },
  baseAvailability: ResupplyAvailability,
): ResupplyAvailability {
  if (routeInfo.routeType === 'buy') {
    return { state: 'expected', delay: routeInfo.supplierDelay ?? 0 };
  }
  return baseAvailability;
}
