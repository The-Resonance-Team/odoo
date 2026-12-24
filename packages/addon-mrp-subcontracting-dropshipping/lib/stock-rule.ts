// Pure ports of Odoo 20 mrp_subcontracting_dropshipping stock.rule extensions.
// Sources: odoo-old/addons/mrp_subcontracting_dropshipping/models/stock_rule.py

export function preparePurchaseOrderPartnerId(input: {
  readonly currentPartnerId: bigint | null;
  readonly companySubcontractingLocationParentPath: string | null;
  readonly locationDestParentPath: string | null;
  readonly locationDestIsSubcontract: boolean;
  readonly rawMaterialProductionSubcontractorId: bigint | null;
}): bigint | null {
  let partnerId = input.currentPartnerId;
  const companyPath = input.companySubcontractingLocationParentPath;
  const destPath = input.locationDestParentPath;
  const companyContains = !!companyPath && !!destPath && destPath.includes(companyPath);
  if (!partnerId && (companyContains || input.locationDestIsSubcontract)) {
    if (input.rawMaterialProductionSubcontractorId !== null) {
      partnerId = input.rawMaterialProductionSubcontractorId;
    }
  }
  return partnerId;
}

export type DomainTuple = readonly [string, string, bigint];

export function makePoGetDomainAddition(input: {
  readonly locationSourceUsage: string;
  readonly locationDestIsSubcontract: boolean;
  readonly partnerId: bigint | null;
}): readonly DomainTuple[] {
  if (
    input.locationSourceUsage === 'supplier' &&
    input.locationDestIsSubcontract &&
    input.partnerId !== null
  ) {
    return [['dest_address_id', '=', input.partnerId]];
  }
  return [];
}
