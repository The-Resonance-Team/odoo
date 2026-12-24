// Pure port of the mrp_subcontracting BoM structure report route and
// availability helpers. Source:
// odoo-old/addons/mrp_subcontracting/report/mrp_report_bom_structure.py:149-214
// (pinned 67611077d3ee).

import { computeQuantity } from '@odoo/addon-uom';
import type { UnitOfMeasure } from '@odoo/addon-uom';

export interface SubcontractRouteInfoInput {
  readonly rules: readonly { readonly action: string; readonly routeDisplayName: string }[];
  readonly bomType: string;
  readonly bomId: bigint | null;
  readonly seller: {
    readonly partnerDisplayName: string;
    readonly minQty: number;
    readonly supplierinfoId: bigint | null;
  } | null;
  /** product.uom_id._compute_quantity(quantity, seller uom). */
  readonly qtySupplierUom: number;
  /** product.uom_id.compare(qtySupplierUom, seller.min_qty), caller-resolved. */
  readonly compareToMinQty: number;
  readonly rulesDelay: number;
  readonly quantity: number;
}

export interface SubcontractRouteInfo {
  readonly routeType: 'subcontract';
  readonly routeName: string;
  readonly routeDetail: string;
  readonly leadTime: number;
  readonly supplierinfoId: bigint | null;
  readonly routeAlert: boolean;
  readonly qtyChecked: number;
  readonly bomId: bigint | null;
}

/**
 * _format_route_info (mrp_report_bom_structure.py:149-172): a buy rule on a
 * subcontract BoM formats the seller's route info; null means the base result
 * is kept (no subcontract rule or no seller).
 */
export function selectSubcontractRouteInfo(
  input: SubcontractRouteInfoInput,
): SubcontractRouteInfo | null {
  const subcontractRules = input.rules.filter(
    (rule) => rule.action === 'buy' && input.bomType === 'subcontract',
  );
  if (subcontractRules.length === 0 || !input.seller) return null;
  return {
    routeType: 'subcontract',
    routeName: subcontractRules[0].routeDisplayName,
    routeDetail: input.seller.partnerDisplayName,
    leadTime: input.rulesDelay,
    supplierinfoId: input.seller.supplierinfoId,
    routeAlert: input.compareToMinQty < 0,
    qtyChecked: input.quantity,
    bomId: input.bomId,
  };
}

export interface SubcontractQuantitiesInput {
  readonly productFreeQty: number;
  readonly productQtyAvailable: number;
  readonly productUom: UnitOfMeasure;
  readonly bomUom: UnitOfMeasure;
  readonly subcontractingLocationId: bigint;
  /** 'Product Unit' decimal precision for the conversion rounding. */
  readonly digits: number;
}

export interface SubcontractQuantities {
  readonly subcontractFreeQty: number;
  readonly subcontractQtyOnHand: number;
  readonly stockLoc: string;
}

/**
 * The subcontract part of _get_quantities_info (mrp_report_bom_structure.py:174-195):
 * the free and on-hand quantities of the product at the subcontracting
 * location, converted to the BoM UoM, with the consumption key.
 */
export function computeSubcontractQuantities(
  input: SubcontractQuantitiesInput,
): SubcontractQuantities {
  const freeQty = computeQuantity(input.productUom, input.productFreeQty, input.bomUom, {
    digits: input.digits,
  });
  const qtyOnHand = computeQuantity(input.productUom, input.productQtyAvailable, input.bomUom, {
    digits: input.digits,
  });
  return {
    subcontractFreeQty: Math.max(freeQty, 0),
    subcontractQtyOnHand: qtyOnHand,
    stockLoc: `subcontract_${input.subcontractingLocationId}`,
  };
}

export interface SubcontractResupplyInput {
  readonly routeType: string;
  readonly baseState: string;
  readonly baseDelay: number | null;
  /** _get_max_component_delay(components): a number, or null for Odoo False. */
  readonly maxComponentDelay: number | null;
  readonly vendorLeadTime: number;
  readonly manufactureLeadTime: number;
  readonly bomDaysToPrepareMo: number;
  readonly routeLeadTime: number;
}

export interface SubcontractResupply {
  readonly state: string;
  readonly delay: number | null;
  readonly leadTime: number;
  /** Set only for a subcontract route with resolved components. */
  readonly manufactureDelay: number | null;
}

/**
 * _get_resupply_availability (mrp_report_bom_structure.py:197-214): on a
 * subcontract route the lead time is the vendor or manufacture delay plus the
 * slowest component; an unresolved component makes it unavailable. The base
 * state and delay are kept for any other route.
 */
export function computeSubcontractResupply(input: SubcontractResupplyInput): SubcontractResupply {
  if (input.routeType !== 'subcontract') {
    return {
      state: input.baseState,
      delay: input.baseDelay,
      leadTime: input.routeLeadTime,
      manufactureDelay: null,
    };
  }
  if (input.maxComponentDelay === null) {
    return {
      state: 'unavailable',
      delay: null,
      leadTime: input.routeLeadTime,
      manufactureDelay: null,
    };
  }
  const resupplyDelay = input.baseDelay ?? 0;
  const subcontractDelay =
    resupplyDelay +
    Math.max(input.vendorLeadTime, input.manufactureLeadTime) +
    input.maxComponentDelay;
  return {
    state: 'estimated',
    delay: subcontractDelay,
    leadTime:
      input.routeLeadTime +
      Math.max(input.vendorLeadTime, input.manufactureLeadTime + input.bomDaysToPrepareMo),
    manufactureDelay:
      input.routeLeadTime + Math.max(input.vendorLeadTime, input.manufactureLeadTime),
  };
}
