// Public entry point: the pure port of Odoo 20 website_timesheet, the portal
// timesheet visibility decision of account.analytic.line._show_portal_timesheets.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/website-timesheet.md maps every method to ported, gap or out of scope.

export type { PortalTimesheetEntry } from './lib/portal-timesheets';
export { PORTAL_TIMESHEETS_XML_ID, showPortalTimesheets } from './lib/portal-timesheets';
