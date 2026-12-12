import { describe, expect, test } from 'bun:test';
import { shouldCheckPresence } from '@odoo/addon-hr-presence';

// Odoo 20 source: odoo-old/addons/hr_presence/models/res_config_settings.py
// (pinned 67611077d3ee), create :7-12. No Odoo test covers it; the cases
// derive from the source.

describe('settings presence check trigger', () => {
  test('no created config enables a control', () => {
    expect(shouldCheckPresence([])).toBe(false);
    expect(
      shouldCheckPresence([{ hrPresenceControlIp: false, hrPresenceControlEmail: false }]),
    ).toBe(false);
  });

  test('the IP control triggers the check', () => {
    expect(
      shouldCheckPresence([{ hrPresenceControlIp: true, hrPresenceControlEmail: false }]),
    ).toBe(true);
  });

  test('the email control triggers the check', () => {
    expect(
      shouldCheckPresence([{ hrPresenceControlIp: false, hrPresenceControlEmail: true }]),
    ).toBe(true);
  });

  test('one enabled config among many is enough', () => {
    // any(config.hr_presence_control_ip or config.hr_presence_control_email ...)
    expect(
      shouldCheckPresence([
        { hrPresenceControlIp: false, hrPresenceControlEmail: false },
        { hrPresenceControlIp: true, hrPresenceControlEmail: false },
        { hrPresenceControlIp: false, hrPresenceControlEmail: false },
      ]),
    ).toBe(true);
  });
});
