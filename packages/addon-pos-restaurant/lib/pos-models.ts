// Port of the small model-level decisions of pos_restaurant
// (odoo-old/addons/pos_restaurant/models/*.py): fired dates, guards, cycle
// checks and search domains. The ORM recordsets stay with the caller.

/** Fired date set on create when a course is created already fired. */
export function firedDateOnCreate(
  vals: { fired?: boolean; firedDate?: unknown },
  now: unknown,
): unknown | null {
  if (vals.fired && !vals.firedDate) {
    return now;
  }
  return null;
}

/** Fired date set on write when a course becomes fired and has none yet. */
export function firedDateOnWrite(
  vals: { fired?: boolean },
  currentFiredDate: unknown,
  now: unknown,
): unknown | null {
  if (vals.fired && !currentFiredDate) {
    return now;
  }
  return null;
}

/** A POS product created in a restaurant session is not storable. */
export function isStorableDefault(
  hasStorableField: boolean,
  isRestaurantSession: boolean,
): boolean | undefined {
  if (hasStorableField && isRestaurantSession) {
    return false;
  }
  return undefined;
}

/** A table with draft orders cannot be deleted or deactivated. */
export function hasDraftOrders(draftOrderCount: number): boolean {
  return draftOrderCount > 0;
}

/** Removing a floor or table used by an open session is refused. */
export function unlinkBlockedByOpenSession(
  hasOpenedSession: boolean,
  hasConfigs: boolean,
): boolean {
  return hasOpenedSession && hasConfigs;
}

/**
 * Whether linking `tableId` under `newParentId` creates a cycle, following the
 * stored parent chain (restaurant.table.set_parent_id after write).
 */
export function wouldCreateCycle(
  tableId: number,
  newParentId: number | null,
  parentById: (id: number) => number | null | undefined,
): boolean {
  if (newParentId === null) {
    return false;
  }
  if (newParentId === tableId) {
    return true;
  }
  const seen = new Set<number>([newParentId]);
  let current = parentById(newParentId);
  while (current != null) {
    if (current === tableId) {
      return true;
    }
    if (seen.has(current)) {
      return false;
    }
    seen.add(current);
    current = parentById(current);
  }
  return false;
}

/** The master presets (take in / take out / delivery) cannot be deleted. */
export const MASTER_PRESET_REFS = [
  'pos_restaurant.pos_takein_preset',
  'pos_restaurant.pos_takeout_preset',
  'pos_restaurant.pos_delivery_preset',
] as const;

export function presetUnlinkBlocked(
  masterPresetIds: readonly number[],
  presetIds: readonly number[],
): boolean {
  return presetIds.some((id) => masterPresetIds.includes(id));
}

/** Search domain of an open order: by uuid, plus the open table order when drafting. */
export function openOrderSearchDomain(input: {
  isRestaurant: boolean;
  uuid: string;
  tableId?: number | null;
  state?: string | null;
  configId?: number | null;
}): Domain | null {
  const { isRestaurant, uuid, tableId, state, configId } = input;
  if (!isRestaurant) {
    return null;
  }
  if (tableId != null && state === 'draft') {
    // Concurrent syncs on the same table conflict here and get retried,
    // finding this open order.
    return [
      '|',
      ['uuid', '=', uuid],
      '&',
      '&',
      ['table_id', '=', tableId],
      ['state', '=', 'draft'],
      ['config_id', '=', configId],
    ];
  }
  return [['uuid', '=', uuid]];
}

export type Domain = Array<[string, string, unknown] | string>;
