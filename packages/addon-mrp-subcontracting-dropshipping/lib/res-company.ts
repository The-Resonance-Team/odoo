// Pure ports of Odoo 20 mrp_subcontracting_dropshipping res.company extensions.
// Sources: odoo-old/addons/mrp_subcontracting_dropshipping/models/res_company.py

export interface SubcontractingDropshippingSequenceVals {
  readonly name: string;
  readonly code: string;
  readonly companyId: bigint;
  readonly prefix: string;
  readonly padding: number;
}

export function buildSubcontractingDropshippingSequenceVals(
  companyName: string,
  companyId: bigint,
): SubcontractingDropshippingSequenceVals {
  return {
    name: `Dropship Subcontractor (${companyName})`,
    code: 'mrp.subcontracting.dropshipping',
    companyId,
    prefix: 'DSC/',
    padding: 5,
  };
}

export interface SubcontractingDropshippingPickingTypeVals {
  readonly name: string;
  readonly companyId: bigint;
  readonly warehouseId: null;
  readonly code: string;
  readonly defaultLocationSrcUsage: string;
  readonly defaultLocationDestIsSubcontractingLocation: true;
  readonly useExistingLots: false;
}

export function buildSubcontractingDropshippingPickingTypeVals(
  companyId: bigint,
): SubcontractingDropshippingPickingTypeVals {
  return {
    name: 'Dropship Subcontractor',
    companyId,
    warehouseId: null,
    code: 'dropship',
    defaultLocationSrcUsage: 'supplier',
    defaultLocationDestIsSubcontractingLocation: true,
    useExistingLots: false,
  };
}

export interface SubcontractingDropshippingRuleVals {
  readonly name: string;
  readonly action: string;
  readonly locationDestIsSubcontractingLocation: true;
  readonly locationSrcUsage: string;
  readonly procureMethod: string;
  readonly routeCode: string;
  readonly companyId: bigint;
}

export function buildSubcontractingDropshippingRuleVals(input: {
  readonly supplierLocationName: string;
  readonly subcontractingLocationName: string;
  readonly companyId: bigint;
}): SubcontractingDropshippingRuleVals {
  return {
    name: `${input.supplierLocationName} → ${input.subcontractingLocationName}`,
    action: 'buy',
    locationDestIsSubcontractingLocation: true,
    locationSrcUsage: 'supplier',
    procureMethod: 'make_to_stock',
    routeCode: 'stock_dropshipping.route_drop_shipping',
    companyId: input.companyId,
  };
}
