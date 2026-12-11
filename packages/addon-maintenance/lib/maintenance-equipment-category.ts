// Pure ports of maintenance.equipment.category computes and the unlink check.
// Source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), lines 28-66.

/** States that count as open in `_compute_maintenance_count` (`:59`). */
export const OPEN_MAINTENANCE_STATES = ['normal', 'changes_requested', 'approved'] as const;

/** States that count as closed in `_compute_maintenance_count` (`:60`). */
export const CLOSED_MAINTENANCE_STATES = ['done', 'cancelled'] as const;

/** The category unlink message (`:66`), including its typographic apostrophe. */
export const CATEGORY_UNLINK_MESSAGE =
  'You can’t delete an equipment category if some equipment or maintenance requests are linked to it.';

/**
 * `_compute_fold` (`:28-33`): a category folds when it has no equipment.
 * The source passes `equipment_count` through a boolean test.
 */
export function computeCategoryFold(equipmentCount: number): boolean {
  return equipmentCount === 0;
}

/**
 * `_compute_equipment_count` (`:49-53`): the read-group rows are an input; a
 * category without a row counts zero.
 */
export function computeCategoryEquipmentCount(
  categoryId: bigint,
  equipmentCounts: ReadonlyMap<bigint, number>,
): number {
  return equipmentCounts.get(categoryId) ?? 0;
}

export interface CategoryMaintenanceCounts {
  readonly maintenanceOpenCount: number;
  readonly maintenanceCount: number;
}

/**
 * `_compute_maintenance_count` (`:55-60`): open states are counted first and
 * the closed states are added to the total. Rows are keyed by category and
 * state, as the source's `(category.id, state)` mapping is.
 */
export function computeCategoryMaintenanceCounts(
  categoryId: bigint,
  stateCounts: ReadonlyMap<bigint, ReadonlyMap<string, number>>,
): CategoryMaintenanceCounts {
  const counts = stateCounts.get(categoryId);
  const countOf = (state: string): number => counts?.get(state) ?? 0;
  const maintenanceOpenCount = OPEN_MAINTENANCE_STATES.reduce(
    (total, state) => total + countOf(state),
    0,
  );
  const maintenanceCount =
    maintenanceOpenCount +
    CLOSED_MAINTENANCE_STATES.reduce((total, state) => total + countOf(state), 0);
  return { maintenanceOpenCount, maintenanceCount };
}

/**
 * `_unlink_except_contains_maintenance_requests` (`:62-66`): returns the
 * UserError message when equipment or requests are linked, else null. The
 * raise is the caller's.
 */
export function checkCategoryUnlink(values: {
  readonly equipmentCount: number;
  readonly maintenanceCount: number;
}): string | null {
  if (values.equipmentCount > 0 || values.maintenanceCount > 0) {
    return CATEGORY_UNLINK_MESSAGE;
  }
  return null;
}
