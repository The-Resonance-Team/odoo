// Pure ports of event.type.booth defaults and field helpers.
// Source: odoo-old/addons/event_booth/models/event_type_booth.py (pinned 67611077d3ee)
//   _get_default_booth_category       :11-15
//   _get_event_booth_fields_whitelist :25-27
// The env search and the one2many writes stay in the caller.

/**
 * The fields copied from an event.type.booth line to an event.booth
 * (`_get_event_booth_fields_whitelist`, event_type_booth.py:25-27).
 */
export const EVENT_BOOTH_FIELDS_WHITELIST = ['name', 'booth_category_id'] as const;

/**
 * `_get_default_booth_category` (event_type_booth.py:11-15): the only booth
 * category, when exactly one exists. The caller runs the search, which like
 * `search([])` sees active categories only.
 */
export function defaultBoothCategory(categoryIds: readonly bigint[]): bigint | null {
  return categoryIds.length === 1 ? categoryIds[0] : null;
}

/** One event.type.booth template line. */
export interface TypeBoothLine {
  readonly name: string | null;
  readonly boothCategoryId: bigint | null;
}

/** The event.booth values copied from a type line. */
export interface EventBoothValues {
  readonly name: string | null;
  readonly boothCategoryId: bigint | null;
}

/**
 * The `Command.create` values for one template line (event_event.py:47-53
 * over the whitelist): a many2one value is written as its id.
 */
export function typeBoothCreateValues(line: TypeBoothLine): EventBoothValues {
  return { name: line.name, boothCategoryId: line.boothCategoryId };
}
