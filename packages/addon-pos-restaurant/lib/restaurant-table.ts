// Port of the restaurant table behavior
// (odoo-old/addons/pos_restaurant/static/src/app/models/restaurant_table.js and
// models/pos_restaurant.py RestaurantTable). The model, its back-links and the
// ORM stay with the caller; links are plain {id, parentId} records.

export interface TableLink {
  id: number;
  parentId?: number | null;
}

export type TableLookup = (id: number) => TableLink | undefined;

/**
 * True when `target` is a descendant of the table with id `tableId`:
 * `t.parent_id && (t.parent_id.id === this.id || this.isParent(t.parent_id))`.
 */
export function tableIsParent(tableId: number, target: TableLink, byId: TableLookup): boolean {
  let current: TableLink | undefined = target;
  const seen = new Set<number>();
  while (current?.parentId != null) {
    if (current.parentId === tableId) {
      return true;
    }
    if (seen.has(current.parentId)) {
      return false;
    }
    seen.add(current.parentId);
    current = byId(current.parentId);
  }
  return false;
}

/** Root ancestor of a table (getParent / rootTable), itself when it has no parent. */
export function rootTableId(tableId: number, byId: TableLookup): number {
  let current = byId(tableId);
  const seen = new Set<number>([tableId]);
  while (current?.parentId != null && !seen.has(current.parentId)) {
    seen.add(current.parentId);
    current = byId(current.parentId);
  }
  return current?.id ?? tableId;
}

/** Display name of a table: `floor name, table number` (Python compute). */
export function computeDisplayName(
  floorName: string | null | undefined,
  tableNumber: number,
): string {
  return `${floorName ?? ''}, ${tableNumber}`;
}

/** The table name shown on the floor plan: the number as a string. */
export function tableName(tableNumber: number): string {
  return tableNumber.toString();
}

/**
 * The parent id to store after `set_parent_id`: unchanged when the parent does
 * not exist, when it is the table itself or when it would create a cycle; the
 * new parent otherwise. `parent_id = false` always clears the link.
 */
export function nextParentId(input: {
  tableId: number;
  newParentId: number | null;
  currentParentId: number | null;
  parentExists: boolean;
  byId: TableLookup;
}): number | null {
  const { tableId, newParentId, currentParentId, parentExists, byId } = input;
  if (newParentId === null) {
    return null;
  }
  if (!parentExists) {
    return currentParentId;
  }
  // Writing then checking _has_cycle: a cycle is reverted to the old parent.
  const parent = byId(newParentId);
  const createsCycle =
    newParentId === tableId || (parent ? tableIsParent(tableId, parent, byId) : false);
  return createsCycle ? currentParentId : newParentId;
}
