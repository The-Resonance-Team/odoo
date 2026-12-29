// Port of the pure decisions of the restaurant POS store
// (odoo-old/addons/pos_restaurant/static/src/app/services/pos_store.js and the
// restaurant patches of actionpad_widget.js, control_buttons.js,
// order_summary.js and payment_screen_payment_lines.js). Nothing here touches
// the store, the router or the UI: inputs are plain values.

export interface Page {
  page: string;
  params: Record<string, unknown>;
}

/** First page of the app: the restaurant keeps the login screen, else its default page. */
export function firstPage(
  baseFirstPage: Page,
  restaurantDefaultPage: Page,
  isRestaurant: boolean,
): Page {
  if (!isRestaurant) {
    return baseFirstPage;
  }
  return baseFirstPage.page === 'LoginScreen'
    ? { page: 'LoginScreen', params: {} }
    : restaurantDefaultPage;
}

/** Default page: the floor screen in table mode, the base default otherwise. */
export function defaultPage(
  baseDefaultPage: Page,
  isRestaurant: boolean,
  defaultScreen: string | undefined,
): Page {
  if (isRestaurant && defaultScreen === 'tables') {
    return { page: 'FloorScreen', params: {} };
  }
  return baseDefaultPage;
}

/** A restaurant config is shareable between devices (pos_config.js isShareable). */
export function isConfigShareable(superShareable: boolean, isRestaurant: boolean): boolean {
  return superShareable || isRestaurant;
}

/** A preset is only offered for direct sales with several presets. */
export function shouldSelectPreset(directSale: boolean, availablePresetCount: number): boolean {
  return directSale && availablePresetCount > 1;
}

/**
 * Before syncing, an order without table and name gets the floating name (or
 * the POS reference) so other devices are not blocked on the register screen.
 */
export function floatingNameForSync(input: {
  hasTable: boolean;
  floatingOrderName: string | null | undefined;
  floatingOrderNameGetter: string | null | undefined;
  posReference: string;
}): string | null | undefined {
  const { hasTable, floatingOrderName, floatingOrderNameGetter, posReference } = input;
  if (hasTable || floatingOrderName) {
    return floatingOrderName;
  }
  return floatingOrderNameGetter || posReference;
}

/** New order opened from the product screen inherits the displayed table. */
export function shouldInheritSelectedTable(input: {
  isRestaurant: boolean;
  screen: string;
  hasTableId: boolean;
  isRefund: boolean;
  currentOrderFinalized: boolean;
  hasSelectedTable: boolean;
}): boolean {
  const { isRestaurant, screen, hasTableId, isRefund, currentOrderFinalized, hasSelectedTable } =
    input;
  return (
    isRestaurant &&
    screen === 'ProductScreen' &&
    !hasTableId &&
    !isRefund &&
    currentOrderFinalized &&
    hasSelectedTable
  );
}

export interface TableLike {
  id: number;
  tableNumber: number;
  parentId?: number | null;
}

/** Search a table by number: the current floor first, then every table. */
export function findTable(
  tableNumber: string | number,
  currentFloorTables: readonly TableLike[],
  allTables: readonly TableLike[],
): TableLike | undefined {
  const wanted = parseInt(String(tableNumber));
  const match = (t: TableLike) => t.tableNumber === wanted;
  return currentFloorTables.find(match) || allTables.find(match);
}

export interface ParentLinkedTable {
  id: number;
  parentId?: number | null;
}

/** The table to open in the UI: its root table when it is linked to a parent. */
export function rootTableForUi(
  table: ParentLinkedTable,
  byId: (id: number) => ParentLinkedTable | undefined,
): ParentLinkedTable {
  let current: ParentLinkedTable | undefined = table;
  const seen = new Set<number>();
  while (current?.parentId != null && !seen.has(current.parentId)) {
    seen.add(current.parentId);
    current = byId(current.parentId) ?? current;
    if (current.id === table.id) {
      break;
    }
  }
  return current ?? table;
}

export type TransferDecision = 'same-table' | 'move' | 'merge';

/** Decides whether a table transfer just selects, moves or merges the order. */
export function prepareOrderTransferDecision(input: {
  destinationRootTableId: number;
  originalTableId: number | null | undefined;
  destinationHasOrders: boolean;
}): TransferDecision {
  const { destinationRootTableId, originalTableId, destinationHasOrders } = input;
  if (destinationRootTableId === originalTableId) {
    return 'same-table';
  }
  if (!destinationHasOrders) {
    return 'move';
  }
  return 'merge';
}

export interface CountedOrder {
  finalized: boolean;
  customerCount: number;
}

/** Guest count of a table: every non-finalized order's count. */
export function customerCountOnTable(orders: readonly CountedOrder[]): number {
  return orders
    .filter((order) => !order.finalized)
    .reduce((count, order) => count + order.customerCount, 0);
}

/** Orders with courses or a table always need a pending-order entry. */
export function shouldCreatePendingOrder(
  superDecision: boolean,
  courseCount: number,
  hasTable: boolean,
): boolean {
  return superDecision || courseCount > 0 || hasTable;
}

/** First unsynced direct-sale order, reused instead of creating another. */
export function findDirectSaleOrder<T extends { isDirectSale: boolean; isSynced: boolean }>(
  orders: readonly T[],
): T | undefined {
  return orders.find((order) => order.isDirectSale && !order.isSynced);
}

export interface AssignableOrder {
  tableId?: number | null;
  finalized: boolean;
  lineCount: number;
  isSynced: boolean;
  floatingOrderName?: string | null;
  presetTime?: unknown;
  presetId?: number | null;
}

/**
 * The empty order reused when a table is opened (PosStore.setTable): the first
 * unsynced order with no table, no name, no preset time and the default preset.
 */
export function findTableAssignmentCandidate<T extends AssignableOrder>(
  orders: readonly T[],
  defaultPresetId: number | null | undefined,
): T | undefined {
  return orders.find(
    (o) =>
      !o.tableId &&
      !o.finalized &&
      o.lineCount === 0 &&
      !o.isSynced &&
      !o.floatingOrderName &&
      !o.presetTime &&
      (!o.presetId || o.presetId === defaultPresetId),
  );
}

/** Guest count must be asked once per order when the preset forces it. */
export function shouldAskGuestCount(input: {
  finalized: boolean;
  isRestaurant: boolean;
  isRefund: boolean;
  usePresets: boolean;
  presetUseGuest: boolean;
  guestSetted: boolean;
}): boolean {
  const { finalized, isRestaurant, isRefund, usePresets, presetUseGuest, guestSetted } = input;
  return !finalized && isRestaurant && !isRefund && usePresets && presetUseGuest && !guestSetted;
}

/**
 * Guest delta of a split order is removed from its original order; returns
 * the original order's new count, null when nothing changes.
 */
export function redistributeGuestCount(
  delta: number,
  originalCount: number,
  originalFinalized: boolean,
): number | null {
  if (!delta || originalFinalized) {
    return null;
  }
  return originalCount - delta;
}
