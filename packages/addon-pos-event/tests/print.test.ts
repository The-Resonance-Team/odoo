import { describe, expect, test } from 'bun:test';

import { EVENT_BADGE_REPORT_XMLID as CORE_BADGE_XMLID } from '../index';
import {
  EVENT_BADGE_REPORT_XMLID,
  EVENT_PRINT_OPTION_LABELS,
  planBadgeDoneWrite,
  shouldAddEventPrintOptions,
} from '../registration';

// Odoo 20 source: odoo-old/addons/pos_event/static/src/app/components/popup/
// print_popup/print_popup.js (pinned 67611077d3ee) :15-50.

describe('print popup and badge decisions (print_popup.js:15-50)', () => {
  test('event print options appear only when registrations exist', () => {
    expect(shouldAddEventPrintOptions(0)).toBe(false);
    expect(shouldAddEventPrintOptions(2)).toBe(true);
    expect(EVENT_PRINT_OPTION_LABELS).toEqual(['Full Page Ticket', 'Badge']);
    expect(EVENT_BADGE_REPORT_XMLID).toBe('event.action_report_event_registration_badge');
    expect(CORE_BADGE_XMLID).toBe(EVENT_BADGE_REPORT_XMLID);
  });

  test('printing a badge marks registrations done only when ids exist', () => {
    expect(planBadgeDoneWrite([])).toBeNull();
    expect(planBadgeDoneWrite([3, 4])).toEqual({
      model: 'event.registration',
      ids: [3, 4],
      values: { state: 'done' },
    });
  });
});
