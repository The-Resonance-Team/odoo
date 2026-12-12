import { describe, expect, test } from 'bun:test';
import { checkManualPresenceAccess, manualPresenceValues } from '@odoo/addon-hr-presence';

// Odoo 20 source: odoo-old/addons/hr_presence/models/hr_employee.py (pinned
// 67611077d3ee), _action_set_manual_presence :80-86, action_set_present :88-89
// and action_set_absent :91-92. No Odoo test covers it; the cases derive from
// the source.

describe('manual presence', () => {
  test('an HR manager may set a manual presence', () => {
    expect(checkManualPresenceAccess(true)).toBeNull();
  });

  test('another user gets the Odoo access message', () => {
    expect(checkManualPresenceAccess(false)).toBe(
      "You don't have the right to do this. Please contact an Administrator.",
    );
  });

  test('setting present writes both flags', () => {
    expect(manualPresenceValues(true)).toEqual({
      manuallySetPresent: true,
      manuallySetPresence: true,
    });
  });

  test('setting absent keeps the manual marker', () => {
    expect(manualPresenceValues(false)).toEqual({
      manuallySetPresent: false,
      manuallySetPresence: true,
    });
  });
});
