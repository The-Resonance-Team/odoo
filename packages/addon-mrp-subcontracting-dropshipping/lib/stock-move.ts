// Pure ports of Odoo 20 mrp_subcontracting_dropshipping stock.move extensions.
// Sources: odoo-old/addons/mrp_subcontracting_dropshipping/models/stock_move.py

export interface SubcontractPathInput {
  readonly partnerSubcontractorParentPath: string | null;
  readonly locationParentPath: string | null;
  readonly locationDestParentPath: string | null;
  readonly locationSourceUsage: string;
  readonly locationDestUsage: string;
}

export function isResupplyDropship(input: {
  readonly subcontractorParentPath: string | null;
  readonly locationDestParentPath: string | null;
  readonly locationSourceUsage: string;
}): boolean {
  const path = input.subcontractorParentPath;
  return (
    !!path &&
    !!input.locationDestParentPath &&
    input.locationDestParentPath.includes(path) &&
    input.locationSourceUsage === 'supplier'
  );
}

export interface DropshippedMoveInput extends SubcontractPathInput {
  readonly baseDropshipped: boolean;
}

export function isDropshipped(input: DropshippedMoveInput): boolean {
  if (input.baseDropshipped) return true;
  const path = input.partnerSubcontractorParentPath;
  if (!path) return false;
  const sourceContains = !!input.locationParentPath && input.locationParentPath.includes(path);
  const resupply = isResupplyDropship({
    subcontractorParentPath: path,
    locationDestParentPath: input.locationDestParentPath,
    locationSourceUsage: input.locationSourceUsage,
  });
  return (sourceContains && input.locationDestUsage === 'customer') || resupply;
}

export interface DropshippedReturnedMoveInput extends SubcontractPathInput {
  readonly baseDropshippedReturned: boolean;
}

export function isDropshippedReturned(input: DropshippedReturnedMoveInput): boolean {
  if (input.baseDropshippedReturned) return true;
  const path = input.partnerSubcontractorParentPath;
  if (!path) return false;
  return (
    input.locationSourceUsage === 'customer' &&
    !!input.locationDestParentPath &&
    input.locationDestParentPath.includes(path)
  );
}

export function isPurchaseReturn(input: {
  readonly basePurchaseReturn: boolean;
  readonly dropshippedReturned: boolean;
}): boolean {
  return input.basePurchaseReturn || input.dropshippedReturned;
}

export interface ResupplyDropshipOfProductionInput {
  readonly finishedMoveDestinationDropshipped: readonly boolean[];
}

export function isResupplyDropshipOfDropshippedProduction(
  input: ResupplyDropshipOfProductionInput,
): boolean {
  return input.finishedMoveDestinationDropshipped.some(Boolean);
}

export interface MovePartnerIdInput {
  readonly rawMaterialProductionSubcontractorId: bigint | null;
  readonly routeId: bigint | null;
  readonly dropshippingRouteId: bigint | null;
  readonly basePartnerId: bigint | null;
}

export function getMovePartnerId(input: MovePartnerIdInput): bigint | null {
  if (
    input.rawMaterialProductionSubcontractorId !== null &&
    input.routeId !== null &&
    input.routeId === input.dropshippingRouteId
  ) {
    return input.rawMaterialProductionSubcontractorId;
  }
  return input.basePartnerId;
}

export interface ValuationData {
  readonly value: number;
  readonly quantity: number;
}

export interface ValueFromAccountMoveInput {
  readonly valuationWithoutExtra: boolean;
  readonly isSubcontract: boolean;
  readonly isDropshipped: boolean;
  readonly purchaseLineId: bigint | null;
  readonly quantity: number;
  readonly lastSubcontractProductionMove: ValuationData | null;
  readonly base: ValuationData;
}

export function getValueFromAccountMove(input: ValueFromAccountMoveInput): ValuationData {
  if (
    !input.valuationWithoutExtra &&
    input.isSubcontract &&
    input.isDropshipped &&
    input.purchaseLineId !== null
  ) {
    const last = input.lastSubcontractProductionMove;
    if (last) {
      const valuedQuantity = last.quantity;
      if (valuedQuantity) {
        return { value: (last.value * input.quantity) / valuedQuantity, quantity: input.quantity };
      }
    }
  }
  return input.base;
}
