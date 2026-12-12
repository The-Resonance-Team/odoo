// Pure ports of event.tag and event.tag.category defaults.
// Source: odoo-old/addons/event/models/event_tag.py (pinned 67611077d3ee)
//   EventTagCategory._default_sequence :14-21
//   EventTag._default_color           :32-33
// The search and the random source stay in the caller.

/**
 * `_default_sequence` (event_tag.py:14-21): one after the highest category
 * sequence, or one when there is none.
 */
export function defaultTagCategorySequence(highestSequence: number | null): number {
  return (highestSequence ?? 0) + 1;
}

/**
 * `_default_color` (event_tag.py:32-33): `randint(1, 11)`, both ends
 * included. `random` returns a value in [0, 1), like Python's random().
 */
export function defaultTagColor(random: () => number = Math.random): number {
  return 1 + Math.floor(random() * 11);
}
