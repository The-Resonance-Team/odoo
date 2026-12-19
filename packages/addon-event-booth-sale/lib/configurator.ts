// Pure ports of event_booth_sale's event.booth.configurator wizard.
// Source: odoo-old/addons/event_booth_sale/wizard/event_booth_configurator.py
// (pinned 67611077d3ee):
//   _compute_event_booth_category_id :24-26
//   _compute_event_booth_ids         :28-30
//   _check_if_no_booth_ids           :32-35
// The create and the views stay in the caller.

export interface BoothConfiguratorSelection {
  readonly eventBoothCategoryId: bigint | null;
  readonly eventBoothIds: readonly bigint[];
}

/**
 * `_compute_event_booth_category_id` (event_booth_configurator.py:24-26) and
 * `_compute_event_booth_ids` (:28-30): each dependency change resets the
 * selection to no category and no booth.
 */
export function computeBoothConfiguratorSelection(): BoothConfiguratorSelection {
  return { eventBoothCategoryId: null, eventBoothIds: [] };
}

/**
 * `_check_if_no_booth_ids` (event_booth_configurator.py:32-35): every wizard
 * needs at least one booth. Returns the ValidationError message, or null;
 * raising is the caller's.
 */
export function checkNoBoothIds(boothIdsPerWizard: readonly (readonly bigint[])[]): string | null {
  if (boothIdsPerWizard.some((boothIds) => boothIds.length === 0)) {
    return 'You have to select at least one booth.';
  }
  return null;
}
