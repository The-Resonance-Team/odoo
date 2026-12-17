// product.template extensions (odoo-old/addons/sale_purchase/models/
// product_template.py):
//   _compute_purchase_ok            :15-18
//   _compute_service_tracking      :20-23
//   _get_saleable_tracking_types   :25-27
//   copy_data                      :42-48
//   _check_vendor_for_service_tracking_subcontract :55-57
//
// The computes only adjust the 'subcontract' service tracking; the seller
// records and the ORM writes stay in the caller.

export interface PurchaseOkInput {
  /** purchase_ok after the base compute. */
  readonly purchaseOk: boolean;
  readonly serviceTracking: string | false | null;
}

/**
 * _compute_purchase_ok: a subcontracting service is always purchasable, since
 * selling it creates the RFQ.
 */
export function computePurchaseOk(input: PurchaseOkInput): boolean {
  return input.serviceTracking === 'subcontract' ? true : input.purchaseOk;
}

export interface ServiceTrackingInput {
  /** service_tracking after the base compute. */
  readonly serviceTracking: string;
  readonly purchaseOk: boolean;
  readonly reinvoicePolicy: string | false | null;
}

/**
 * _compute_service_tracking: subcontracting only survives when the product is
 * purchasable and not reinvoiced; otherwise the tracking is reset to 'no'.
 */
export function computeServiceTracking(input: ServiceTrackingInput): string {
  if (input.serviceTracking !== 'subcontract') return input.serviceTracking;
  if (!input.purchaseOk || input.reinvoicePolicy !== 'no') return 'no';
  return input.serviceTracking;
}

/** _get_saleable_tracking_types: saleable service tracking types plus subcontract. */
export function getSaleableTrackingTypes(baseTypes: readonly string[]): string[] {
  return [...baseTypes, 'subcontract'];
}

export interface CopiedServiceTrackingInput {
  /** vals['service_tracking'] of the copied values. */
  readonly serviceTracking: string | false | null;
  /** vals['seller_ids'] is set: vendors are copied. */
  readonly hasSellerIds: boolean;
}

/**
 * copy_data: a copied subcontracting service loses its tracking when the
 * vendors are not copied, because it could not generate an RFQ.
 */
export function computeCopiedServiceTracking(
  input: CopiedServiceTrackingInput,
): string | false | null {
  if (input.serviceTracking === 'subcontract' && !input.hasSellerIds) return 'no';
  return input.serviceTracking;
}

export const SUBCONTRACT_VENDOR_REQUIRED =
  'Please define the vendor from whom you would like to purchase this service automatically.';

/**
 * _check_vendor_for_service_tracking_subcontract: returns the validation
 * message when the product has no vendor, null when it is valid. Odoo raises
 * ValidationError; the caller decides how to fail. The message is English
 * (translation not ported).
 */
export function checkVendorForSubcontract(sellerCount: number): string | null {
  return sellerCount === 0 ? SUBCONTRACT_VENDOR_REQUIRED : null;
}
