// Pure ports of Odoo 20 mrp_subcontracting_dropshipping stock.picking extensions.
// Sources: odoo-old/addons/mrp_subcontracting_dropshipping/models/stock_picking.py

export function computeIsDropship(
  locationDestIsSubcontract: boolean,
  locationSourceUsage: string,
): boolean {
  return locationDestIsSubcontract && locationSourceUsage === 'supplier';
}

export function getWarehouseForSubcontractMove(input: {
  readonly saleLineWarehouseId: bigint | null;
  readonly superWarehouseId: bigint | null;
}): bigint | null {
  if (input.saleLineWarehouseId !== null) return input.saleLineWarehouseId;
  return input.superWarehouseId;
}

export function prepareSubcontractMoValsPickingType(input: {
  readonly currentPickingTypeId: bigint | null;
  readonly locationDestUsage: string;
  readonly locationDestIsSubcontract: boolean;
  readonly defaultWarehouseSubcontractingTypeId: bigint | null;
}): bigint | null {
  if (input.currentPickingTypeId !== null) return input.currentPickingTypeId;
  if (input.locationDestUsage === 'customer' || input.locationDestIsSubcontract) {
    return input.defaultWarehouseSubcontractingTypeId;
  }
  return input.currentPickingTypeId;
}
