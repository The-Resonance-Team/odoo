// Pure port of the event.event community-menu compute.
// Source: odoo-old/addons/website_event_track_quiz/models/event_event.py
// (pinned 67611077d3ee):
//   _compute_community_menu :10-19
// The recordset loop, `_origin` and the writes stay with the caller.

export interface CommunityMenuValues {
  /** Current `event_type_id` id, null when unset. */
  readonly eventTypeId: bigint | null;
  /** `_origin.event_type_id` id, null when unset. */
  readonly originEventTypeId: bigint | null;
  /** `event_type_id.community_menu`; read only when the type changed. */
  readonly eventTypeCommunityMenu: boolean;
  readonly websiteMenu: boolean;
  readonly originWebsiteMenu: boolean;
  readonly communityMenu: boolean;
}

/**
 * `_compute_community_menu` (:10-19): a changed event type copies its
 * community menu flag; otherwise enabling the website menu enables the
 * community menu when it changed or is still off; disabling the website menu
 * disables it. Every other case keeps the current value.
 */
export function computeCommunityMenu(values: CommunityMenuValues): boolean {
  if (values.eventTypeId != null && values.eventTypeId !== values.originEventTypeId) {
    return values.eventTypeCommunityMenu;
  }
  if (
    values.websiteMenu &&
    (values.websiteMenu !== values.originWebsiteMenu || !values.communityMenu)
  ) {
    return true;
  }
  if (!values.websiteMenu) {
    return false;
  }
  return values.communityMenu;
}
