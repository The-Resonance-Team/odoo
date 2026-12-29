// Pure ports of the stock_delivery stock.package.type extensions.
// Source: odoo-old/addons/stock_delivery/models/stock_package_type.py
// (pinned 67611077d3ee), lines cited per function.
// The carrier search, the ORM writes and the UoM label compute stay with the
// caller.

/**
 * `_onchange_carrier_type` (:12-18): the shipper package code is the matching
 * carrier's default custom package code, and unset without a carrier.
 */
export function computeShipperPackageCode(input: {
  readonly matchingCarrierFound: boolean;
  /** carrier._get_default_custom_package_code(); null is Odoo False. */
  readonly defaultCustomPackageCode: string | null;
}): string | null {
  return input.matchingCarrierFound ? input.defaultCustomPackageCode : null;
}

/**
 * `_compute_length_uom_name` (:20-30): packages with a carrier integration
 * get an empty length UoM label; the others keep the super compute. Returns
 * the indices of each group.
 */
export function splitPackagesByCarrier(packageCarrierTypes: readonly (string | null)[]): {
  readonly withCarrier: number[];
  readonly withoutCarrier: number[];
} {
  const withCarrier: number[] = [];
  const withoutCarrier: number[] = [];
  packageCarrierTypes.forEach((carrierType, index) => {
    if (carrierType && carrierType !== 'none') withCarrier.push(index);
    else withoutCarrier.push(index);
  });
  return { withCarrier, withoutCarrier };
}
