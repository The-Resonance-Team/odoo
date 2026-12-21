import { describe, expect, test } from 'bun:test';

import { PORTAL_TIMESHEETS_XML_ID, showPortalTimesheets } from '../index';

// Source: odoo-old/addons/website_timesheet/models/account_analytic_line.py:7-13
// (Odoo 20 @ 67611077d3ee). website_timesheet has no Python tests; the cases
// follow the expression bool(entry and entry.show_in_portal).

describe('showPortalTimesheets', () => {
  test('resolves the hr_timesheet portal entry', () => {
    // env.ref("hr_timesheet.portal_timesheets", raise_if_not_found=False), :12.
    expect(PORTAL_TIMESHEETS_XML_ID).toBe('hr_timesheet.portal_timesheets');
  });

  test('a missing portal entry hides timesheets', () => {
    // raise_if_not_found=False returns an empty recordset, which is falsy.
    expect(showPortalTimesheets(null)).toBe(false);
  });

  test('an entry shown in the portal keeps timesheets visible', () => {
    // portal.entry.show_in_portal defaults to True (portal_entry.py:16).
    expect(showPortalTimesheets({ showInPortal: true })).toBe(true);
  });

  test('an entry hidden from the portal hides timesheets', () => {
    expect(showPortalTimesheets({ showInPortal: false })).toBe(false);
  });

  test('a null show_in_portal is falsy like a NULL Odoo Boolean', () => {
    expect(showPortalTimesheets({ showInPortal: null })).toBe(false);
  });

  test('returns a boolean, not the field value', () => {
    // bool() normalizes the `entry and entry.show_in_portal` expression.
    expect(typeof showPortalTimesheets({ showInPortal: true })).toBe('boolean');
  });
});
