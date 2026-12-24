// Pure port of Odoo 20 mrp_subcontracting subcontracting-production
// synchronization. Source: odoo-old/addons/mrp_subcontracting/models/stock_move.py
// (pinned 67611077d3ee). _sync_subcontracting_productions reconciles the
// subcontract receipt move lines with their productions: the ORM writes, the
// production split and the unlink stay with the caller.

export interface SubcontractingProductionRef {
  readonly id: bigint;
  readonly productQty: number;
  /** lot_producing_ids[0], or null. */
  readonly lotId: bigint | null;
}

export interface SubcontractingMoveLineRef {
  readonly lotId: bigint | null;
  /** quantity converted to the product UoM (quantity_product_uom). */
  readonly quantityProductUom: number;
}

export type UomEqual = (left: number, right: number) => boolean;

export interface UntrackedSyncInput {
  readonly quantity: number;
  readonly productUomQty: number;
  readonly productions: readonly SubcontractingProductionRef[];
  readonly uomEqual: UomEqual;
}

export interface UntrackedSyncPlan {
  readonly quantityChanges: readonly {
    readonly productionId: bigint;
    readonly productQty: number;
  }[];
  readonly assignProductionIds: readonly bigint[];
}

/**
 * The untracked branch of _sync_subcontracting_productions (stock_move.py:224-232):
 * the receipt quantity drives the production quantity, and the production is
 * re-assigned after the change.
 */
export function planUntrackedSync(input: UntrackedSyncInput): UntrackedSyncPlan | null {
  if (input.productions.length === 0) return null;
  const quantityChanges: { productionId: bigint; productQty: number }[] = [];
  for (const production of input.productions) {
    if (input.uomEqual(production.productQty, input.quantity)) continue;
    quantityChanges.push({
      productionId: production.id,
      productQty: input.quantity || input.productUomQty,
    });
  }
  return {
    quantityChanges,
    assignProductionIds: quantityChanges.length > 0 ? input.productions.map((p) => p.id) : [],
  };
}

export interface TrackedSyncInput {
  readonly productions: readonly SubcontractingProductionRef[];
  readonly moveLines: readonly SubcontractingMoveLineRef[];
  readonly uomEqual: UomEqual;
}

export interface TrackedSyncPlan {
  /** The move line quantities grouped by lot, in first-seen order. */
  readonly quantityByLot: readonly { readonly lotId: bigint | null; readonly quantity: number }[];
  readonly quantityChanges: readonly {
    readonly productionId: bigint;
    readonly productQty: number;
  }[];
  readonly productionsToCreate: readonly {
    readonly lotId: bigint | null;
    readonly quantity: number;
  }[];
  /** The production split to create the new MOs, or null. */
  readonly splitProductionId: bigint | null;
  /** The quantities given to the split: the source quantity then each new lot quantity. */
  readonly splitQuantities: readonly number[];
  /** The lots assigned, in order, to the split's new MOs. */
  readonly newProductionLotIds: readonly bigint[];
  /** A last orphan production kept open, with its lot cleared, or null. */
  readonly productionToKeepLotless: bigint | null;
  readonly productionsToDelete: readonly bigint[];
  /** Productions to assign once the plan is applied. */
  readonly assignProductionIds: readonly bigint[];
  /** New MOs are assigned after creation. */
  readonly assignAfterCreate: boolean;
}

/**
 * The tracked branch of _sync_subcontracting_productions (stock_move.py:233-268):
 * one production per lot, quantities reconciled per lot, missing lots created by
 * splitting the first production, and orphan productions removed while always
 * keeping one lotless production open.
 */
export function planTrackedSync(input: TrackedSyncInput): TrackedSyncPlan | null {
  if (input.productions.length === 0) return null;
  const quantityByLot: { lotId: bigint | null; quantity: number }[] = [];
  for (const line of input.moveLines) {
    const entry = quantityByLot.find((item) => item.lotId === line.lotId);
    if (entry) entry.quantity += line.quantityProductUom;
    else quantityByLot.push({ lotId: line.lotId, quantity: line.quantityProductUom });
  }
  const quantityChanges: { productionId: bigint; productQty: number }[] = [];
  const productionsToCreate: { lotId: bigint | null; quantity: number }[] = [];
  const assignProductionIds: bigint[] = [];
  for (const { lotId, quantity } of quantityByLot) {
    const lotMos = input.productions.filter((production) =>
      lotId !== null ? production.lotId === lotId : production.lotId === null,
    );
    if (lotMos.length === 0) {
      productionsToCreate.push({ lotId, quantity });
      continue;
    }
    for (const production of lotMos) {
      if (input.uomEqual(production.productQty, quantity)) continue;
      quantityChanges.push({ productionId: production.id, productQty: quantity });
      if (!assignProductionIds.includes(production.id)) assignProductionIds.push(production.id);
    }
  }
  const lotIds = new Set(
    quantityByLot.filter((entry) => entry.lotId !== null).map((entry) => entry.lotId),
  );
  const hasLotlessLines = quantityByLot.some((entry) => entry.lotId === null);
  const orphans = input.productions.filter((production) =>
    production.lotId !== null ? !lotIds.has(production.lotId) : !hasLotlessLines,
  );
  let productionToKeepLotless: bigint | null = null;
  let productionsToDelete: bigint[] = [];
  // The new MOs created for missing lots are never orphans, so they count
  // towards the productions that remain after the split.
  if (orphans.length === input.productions.length + productionsToCreate.length) {
    productionToKeepLotless = orphans[orphans.length - 1].id;
    productionsToDelete = orphans.slice(0, -1).map((production) => production.id);
  } else {
    productionsToDelete = orphans.map((production) => production.id);
  }
  const splitProduction = productionsToCreate.length > 0 ? input.productions[0] : null;
  return {
    quantityByLot,
    quantityChanges,
    productionsToCreate,
    splitProductionId: splitProduction?.id ?? null,
    splitQuantities: splitProduction
      ? [splitProduction.productQty, ...productionsToCreate.map((entry) => entry.quantity)]
      : [],
    newProductionLotIds: productionsToCreate
      .map((entry) => entry.lotId)
      .filter((lotId): lotId is bigint => lotId !== null),
    productionToKeepLotless,
    productionsToDelete,
    assignProductionIds,
    assignAfterCreate: productionsToCreate.length > 0,
  };
}
