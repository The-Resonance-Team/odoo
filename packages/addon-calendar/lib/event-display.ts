// Pure ports of the calendar.event display name compute and its privacy
// check. Source: odoo-old/addons/calendar/models/calendar_event.py (pinned
// 67611077d3ee)
//   _check_private_event_conditions :1132-1161
//   _compute_display_name          :1163-1168
// Recordsets, access rules, translations and the ORM stay in the caller.

export type EffectivePrivacy = 'public' | 'private' | 'confidential' | 'members_only' | null;

export type CalendarAccessRole = 'owner' | 'writer' | null;

export interface PrivateEventValues {
  /** `effective_privacy`; null for Odoo's False. */
  readonly effectivePrivacy: EffectivePrivacy;
  /** `env.user._is_internal()`. */
  readonly isInternalUser: boolean;
  /** `user_id.id` (the organizer); null for Odoo's False. */
  readonly organizerId: number | null;
  /** `env.uid`. */
  readonly currentUserId: number;
  /** `create_uid.id`. */
  readonly createUid: number | null;
  /** `env.user.partner_id.id`. */
  readonly currentPartnerId: number | null;
  /** `partner_ids.ids`. */
  readonly partnerIds: readonly number[];
  /** `calendar_id.user_access_role`; null without a calendar or access. */
  readonly calendarAccessRole: CalendarAccessRole;
}

/**
 * `_check_private_event_conditions` (calendar_event.py:1132-1161): true when
 * the event must be hidden from the current user.
 */
export function checkPrivateEventConditions(values: PrivateEventValues): boolean {
  if (values.effectivePrivacy === 'public') {
    return false;
  }
  if (values.effectivePrivacy === 'confidential' && values.isInternalUser) {
    return false;
  }
  const isOrganizer = values.organizerId !== null && values.organizerId === values.currentUserId;
  const isCreator = values.createUid !== null && values.createUid === values.currentUserId;
  const isAttendee =
    values.currentPartnerId !== null && values.partnerIds.includes(values.currentPartnerId);
  if (isOrganizer || isCreator || isAttendee) {
    return false;
  }
  const hasCalendarWriteAccess =
    values.calendarAccessRole === 'owner' || values.calendarAccessRole === 'writer';
  if (values.calendarAccessRole === 'owner') {
    return false;
  }
  if (values.effectivePrivacy === 'members_only') {
    return !hasCalendarWriteAccess;
  }
  return true;
}

export interface DisplayNameValues extends PrivateEventValues {
  readonly name: string;
}

/**
 * `_compute_display_name` (calendar_event.py:1163-1168): a hidden event shows
 * 'Busy' instead of its name; a visible one keeps it.
 */
export function computeEventDisplayName(values: DisplayNameValues): string {
  return checkPrivateEventConditions(values) ? 'Busy' : values.name;
}
