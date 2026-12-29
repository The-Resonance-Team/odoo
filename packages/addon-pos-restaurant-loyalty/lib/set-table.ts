// Pure port of pos_restaurant_loyalty's table-change reward refresh decision.
// Source: odoo-old/addons/pos_restaurant_loyalty/static/src/overrides/models/pos_store.js
// (pinned 67611077d3ee).

/**
 * Post-actions required after a restaurant table is selected/changed.
 *
 * Odoo patches `PosStore.setTable` to await `super.setTable(...)` and then
 * `await this.updateRewards()`. The bridge's only decision is that a table
 * change must refresh loyalty rewards so rewards stay attached to the current
 * order when moving between tables/floors.
 */
export const POST_SET_TABLE_ACTIONS = ['updateRewards'] as const;

export type PostSetTableAction = (typeof POST_SET_TABLE_ACTIONS)[number];

/** Whether loyalty rewards must be refreshed after setting a table. */
export function shouldRefreshRewardsAfterSetTable(): boolean {
  return true;
}

/** Ordered post-table actions required by the pos_restaurant_loyalty bridge. */
export function planPostSetTableActions(): readonly PostSetTableAction[] {
  return POST_SET_TABLE_ACTIONS;
}
