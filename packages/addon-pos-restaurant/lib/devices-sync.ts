// Port of the multi-device order merge decisions
// (odoo-old/addons/pos_restaurant/static/src/app/utils/devices_synchronisation.js
// and the post-sync cleanup of services/pos_store.js). The models and the
// IndexedDB synchronisation stay with the caller.

export interface SyncOrder {
  id: number;
  uuid: string;
  isSynced: boolean;
  finalized: boolean;
  tableId?: number | null;
  lineIds: readonly number[];
}

export interface TableOrderGroup {
  tableId: number;
  orders: SyncOrder[];
}

/** Open (non finalized) orders that have a table, grouped by table id. */
export function groupOpenOrdersByTable(orders: readonly SyncOrder[]): TableOrderGroup[] {
  const groups = new Map<number, SyncOrder[]>();
  for (const order of orders) {
    if (!order.finalized && order.tableId != null) {
      const group = groups.get(order.tableId);
      if (group) {
        group.push(order);
      } else {
        groups.set(order.tableId, [order]);
      }
    }
  }
  return [...groups.entries()].map(([tableId, groupOrders]) => ({
    tableId,
    orders: groupOrders,
  }));
}

/**
 * A table group needs a merge when it holds several orders, except when there
 * is at most one local and one synced order: that is the normal open-order case.
 */
export function shouldMergeTableOrders(orders: readonly SyncOrder[]): boolean {
  if (orders.length <= 1) {
    return false;
  }
  const localOrders = orders.filter((order) => !order.isSynced);
  const syncedOrders = orders.filter((order) => order.isSynced);
  if (
    (syncedOrders.length === 0 || localOrders.length === 0) &&
    syncedOrders.length <= 1 &&
    localOrders.length <= 1
  ) {
    return false;
  }
  return true;
}

export interface TableMergePlan {
  tableId: number;
  /**
   * The synced order that receives the lines: the highest-id synced order.
   * Undefined when there is no synced order, which the source also allows for
   * a group of several local orders.
   */
  uniqueOrderUuid: string | undefined;
  lineMoves: Array<{ fromUuid: string; lineIds: readonly number[] }>;
  deleteOrderUuids: string[];
  /** Set when the currently selected order is merged away. */
  redirectSelection: boolean;
}

/**
 * Merge plan of one table group, in source order: local orders first, then the
 * remaining synced orders are drained into the last synced one.
 */
export function buildTableMergePlan(
  group: TableOrderGroup,
  selectedOrderUuid?: string | null,
): TableMergePlan | null {
  if (!shouldMergeTableOrders(group.orders)) {
    return null;
  }
  const localOrders = group.orders.filter((order) => !order.isSynced);
  const syncedOrders = group.orders.filter((order) => order.isSynced).sort((a, b) => a.id - b.id);

  const uniqueOrder = syncedOrders.pop();
  const lineMoves = [...localOrders, ...syncedOrders].map((order) => ({
    fromUuid: order.uuid,
    lineIds: order.lineIds,
  }));
  const mergedUuids = [...localOrders, ...syncedOrders].map((order) => order.uuid);
  return {
    tableId: group.tableId,
    uniqueOrderUuid: uniqueOrder?.uuid,
    lineMoves,
    deleteOrderUuids: mergedUuids,
    redirectSelection: !!selectedOrderUuid && mergedUuids.includes(selectedOrderUuid),
  };
}

export interface EmptyOrderCleanup {
  syncedOrderUuid: string;
  emptyOrderUuids: string[];
  /** The displayed order is one of the removed empty orders. */
  redirectCurrentOrder: boolean;
}

/**
 * After a sync the server may have merged a table order into the open order,
 * leaving the local order empty: it must be removed without a server delete.
 */
export function emptyLocalOrdersMergedOnTable(
  syncedOrders: readonly SyncOrder[],
  allOrders: readonly SyncOrder[],
  currentOrderUuid?: string | null,
): EmptyOrderCleanup[] {
  const result: EmptyOrderCleanup[] = [];
  for (const order of syncedOrders.filter((o) => o.tableId != null && !o.finalized)) {
    const merged = allOrders.filter(
      (o) => !o.isSynced && o.tableId === order.tableId && o.lineIds.length === 0,
    );
    if (merged.length === 0) {
      continue;
    }
    const emptyOrderUuids = merged.map((o) => o.uuid);
    result.push({
      syncedOrderUuid: order.uuid,
      emptyOrderUuids,
      redirectCurrentOrder: !!currentOrderUuid && emptyOrderUuids.includes(currentOrderUuid),
    });
  }
  return result;
}
