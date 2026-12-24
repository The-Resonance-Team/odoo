// Pure ports of Odoo 20 report.mrp.report_bom_structure bridges in
// mrp_subcontracting_purchase. Source:
// odoo-old/addons/mrp_subcontracting_purchase/report/mrp_report_bom_structure.py
//   _is_buy_route             :11-12
//   _get_resupply_availability :15-23
// super() results are inputs; the caller applies the updated route_info.

/**
 * _is_buy_route (:11-12): a subcontract BoM is not replenished through the buy
 * route even when the generic rule says it is.
 */
export function isBuyRouteForSubcontract(superResult: boolean, bomType: string | null): boolean {
  return superResult && (bomType === null || bomType !== 'subcontract');
}

export interface SubcontractResupplyAvailabilityInput {
  readonly routeType: string | null;
  /** super()._get_resupply_availability(route_info, components). */
  readonly superState: string;
  readonly superDelay: number;
  /** route_info['bom'].company_id.days_to_purchase. */
  readonly daysToPurchase: number;
  /** route_info['lead_time']. */
  readonly leadTime: number;
  /** route_info['manufacture_delay']. */
  readonly manufactureDelay: number;
}

export interface SubcontractResupplyAvailabilityResult {
  readonly state: string;
  readonly delay: number;
  readonly leadTime: number;
  readonly manufactureDelay: number;
}

/**
 * _get_resupply_availability (:15-23): a subcontract route with a delay always
 * adds Days to Purchase to the route lead/manufacture delays and the estimated
 * resupply delay.
 */
export function computeSubcontractResupplyAvailability(
  input: SubcontractResupplyAvailabilityInput,
): SubcontractResupplyAvailabilityResult {
  if (input.routeType === 'subcontract' && input.superDelay) {
    return {
      state: 'estimated',
      delay: input.superDelay + input.daysToPurchase,
      leadTime: input.leadTime + input.daysToPurchase,
      manufactureDelay: input.manufactureDelay + input.daysToPurchase,
    };
  }
  return {
    state: input.superState,
    delay: input.superDelay,
    leadTime: input.leadTime,
    manufactureDelay: input.manufactureDelay,
  };
}
