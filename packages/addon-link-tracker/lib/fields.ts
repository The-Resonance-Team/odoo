// Field lists and literal constants of Odoo 20 `link.tracker`
// (addons/link_tracker/models/link_tracker.py:16-20).

/** `LINK_TRACKER_UNIQUE_FIELDS` (link_tracker.py:16), in source order. */
export const LINK_TRACKER_UNIQUE_FIELDS = [
  'url',
  'campaign_id',
  'medium_id',
  'source_id',
  'utm_reference',
  'label',
] as const;

export type LinkTrackerUniqueField = (typeof LINK_TRACKER_UNIQUE_FIELDS)[number];

/** `LINK_TRACKER_MIN_CODE_LENGTH` (link_tracker.py:20). */
export const LINK_TRACKER_MIN_CODE_LENGTH = 3;
