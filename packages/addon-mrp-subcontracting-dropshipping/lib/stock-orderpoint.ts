// Pure ports of Odoo 20 mrp_subcontracting_dropshipping stock.warehouse.orderpoint extensions.
// Sources: odoo-old/addons/mrp_subcontracting_dropshipping/models/stock_orderpoint.py

export function prepareProcurementPartnerId(input: {
  readonly currentPartnerId: bigint | null;
  readonly locationIsSubcontract: boolean;
  readonly subcontractorIds: readonly bigint[];
}): bigint | null {
  if (
    !input.currentPartnerId &&
    input.locationIsSubcontract &&
    input.subcontractorIds.length === 1
  ) {
    return input.subcontractorIds[0] ?? null;
  }
  return input.currentPartnerId;
}
