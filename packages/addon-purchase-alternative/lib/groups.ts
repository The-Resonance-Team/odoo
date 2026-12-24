// Pure ports of Odoo 20 purchase_alternative group decisions.
// Source: odoo-old/addons/purchase_alternative/models/purchase.py
//   purchase.order.group.write :14-18
//   purchase.order.create      :48-58
//   purchase.order.write       :60-82
//
// Groups are plain values here: { id, orderIds }. The ORM writes, unlinks and
// one2many inverse machinery stay with the caller.

export interface PurchaseGroup {
  readonly id: number;
  readonly orderIds: readonly number[];
}

function uniqueIds(ids: readonly number[]): number[] {
  return [...new Set(ids)];
}

/**
 * purchase.order.group.write (purchase.py:14-18): after any write a group with
 * one or no order left implodes, so Odoo unlinks it.
 */
export function selectGroupsToUnlink(groups: readonly PurchaseGroup[]): number[] {
  return groups.filter((group) => group.orderIds.length <= 1).map((group) => group.id);
}

export interface AlternativeLinkWriteInput {
  /** The purchase.order ids the write applies to (self). */
  readonly selfIds: readonly number[];
  /** alternative_po_ids after the write. */
  readonly alternativeIds: readonly number[];
  /** purchase_group_id after the write, or null when unset. */
  readonly currentGroupId: number | null;
}

export interface AlternativeLinkWritePlan {
  /** Order ids of the group to create, or null when no group is created. */
  readonly createGroupOrderIds: readonly number[] | null;
  /** Whether the current group must be unlinked. */
  readonly unlinkCurrentGroup: boolean;
}

/**
 * purchase.order.write (purchase.py:66-73), alternative_po_ids branch: linking
 * ungrouped orders creates one group with every linked order; a group left with
 * at most one order is unlinked.
 */
export function planAlternativeLinkWrite(
  input: AlternativeLinkWriteInput,
): AlternativeLinkWritePlan {
  if (input.alternativeIds.length === 0) {
    return { createGroupOrderIds: null, unlinkCurrentGroup: false };
  }
  const linkedOrderIds = uniqueIds([...input.selfIds, ...input.alternativeIds]);
  if (input.currentGroupId === null && linkedOrderIds.length > uniqueIds(input.selfIds).length) {
    return { createGroupOrderIds: linkedOrderIds, unlinkCurrentGroup: false };
  }
  if (input.currentGroupId !== null && linkedOrderIds.length <= 1) {
    return { createGroupOrderIds: null, unlinkCurrentGroup: true };
  }
  return { createGroupOrderIds: null, unlinkCurrentGroup: false };
}

export interface PurchaseGroupMergeInput {
  /** purchase_group_id before the write, or null. */
  readonly originalGroup: PurchaseGroup | null;
  /** purchase_group_id after the write, or null. */
  readonly targetGroup: PurchaseGroup | null;
}

export interface PurchaseGroupMergePlan {
  readonly unlinkedGroupIds: number[];
  /** Order ids that join the target group, empty when nothing merges. */
  readonly unionOrderIds: number[];
}

/**
 * purchase.order.write (purchase.py:74-82), purchase_group_id branch: when an
 * order moves to another group, the group it left is unlinked and its remaining
 * orders join the target group. The source branch only runs for a truthy new
 * purchase_group_id, so the target is normally set.
 */
export function planPurchaseGroupMerge(input: PurchaseGroupMergeInput): PurchaseGroupMergePlan {
  const { originalGroup, targetGroup } = input;
  if (!originalGroup || originalGroup.id === targetGroup?.id) {
    return { unlinkedGroupIds: [], unionOrderIds: [] };
  }
  const targetOrderIds = new Set(targetGroup?.orderIds ?? []);
  const unionOrderIds = originalGroup.orderIds.filter((id) => !targetOrderIds.has(id));
  return { unlinkedGroupIds: [originalGroup.id], unionOrderIds };
}

export interface OriginAlternativeCreateInput {
  /** The origin purchase.order ids. */
  readonly originPoIds: readonly number[];
  /** purchase_group_id.order_ids of the origin, or null when it has no group. */
  readonly originGroupOrderIds: readonly number[] | null;
  /** Ids of the newly created alternative orders. */
  readonly newPoIds: readonly number[];
}

export interface OriginAlternativeCreatePlan {
  readonly createGroupOrderIds: readonly number[] | null;
  readonly unionGroupOrderIds: readonly number[];
}

/**
 * purchase.order.create (purchase.py:49-58): a PO created as an alternative
 * joins the origin's group when it has one, else a group is created for the
 * origin and the new orders.
 */
export function planOriginAlternativeCreate(
  input: OriginAlternativeCreateInput,
): OriginAlternativeCreatePlan {
  if (input.originGroupOrderIds !== null) {
    return { createGroupOrderIds: null, unionGroupOrderIds: uniqueIds(input.newPoIds) };
  }
  return {
    createGroupOrderIds: uniqueIds([...input.originPoIds, ...input.newPoIds]),
    unionGroupOrderIds: [],
  };
}
