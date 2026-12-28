// Pure ports of Microsoft Calendar recurrence decisions.
// Source: odoo-old/addons/microsoft_calendar/models/calendar_recurrence_rule.py (pinned 67611077d3ee).

import { getRecurrence, type MicrosoftEventData } from './microsoft-event';

/** MAX_RECURRENT_EVENT used when expanding series (microsoft_sync.py:28, calendar_event.py:35). */
export const MAX_RECURRENT_EVENT = 720;

/**
 * _microsoft_to_odoo_values (calendar_recurrence_rule.py:237-248): convert a
 * Microsoft seriesMaster to Odoo recurrence values.
 */
export function computeOdooRecurrenceValuesFromMicrosoft(
  microsoftRecurrence: MicrosoftEventData,
  options: { readonly withIds?: boolean } = {},
): Record<string, unknown> {
  const recurrence = getRecurrence(microsoftRecurrence);
  if (options.withIds) {
    return {
      ...recurrence,
      microsoft_id: typeof microsoftRecurrence.id === 'string' ? microsoftRecurrence.id : null,
      ms_universal_event_id:
        typeof microsoftRecurrence.iCalUId === 'string' ? microsoftRecurrence.iCalUId : null,
    };
  }
  return { ...recurrence };
}

/**
 * Recurrence need_sync_m is False by default and set to False when updating
 * from Outlook-computed rrule (calendar_recurrence_rule.py:15-36).
 */
export const RECURRENCE_DEFAULT_NEED_SYNC_M = false;
