// Pure ports of the pos_event print popup and report decisions.
// Source: odoo-old/addons/pos_event/static/src/app/components/popup/
// print_popup/print_popup.js (pinned 67611077d3ee) :15-50 and
// models/pos_order.py:67-71. Report actions and writes stay in the caller.

import { EVENT_BADGE_REPORT_XMLID } from './load-data';

/** The print list adds ticket/badge options when the order has registrations. */
export function shouldAddEventPrintOptions(registrationCount: number): boolean {
  return registrationCount > 0;
}

export const EVENT_PRINT_OPTION_LABELS = ['Full Page Ticket', 'Badge'] as const;

export interface BadgeDoneWrite {
  readonly model: 'event.registration';
  readonly ids: readonly number[];
  readonly values: { readonly state: 'done' };
}

/**
 * `printEventBadge` (:41-50): after printing, registrations are marked done
 * only when at least one registration id exists.
 */
export function planBadgeDoneWrite(registrationIds: readonly number[]): BadgeDoneWrite | null {
  if (registrationIds.length === 0) {
    return null;
  }
  return {
    model: 'event.registration',
    ids: [...registrationIds],
    values: { state: 'done' },
  };
}

export { EVENT_BADGE_REPORT_XMLID };
