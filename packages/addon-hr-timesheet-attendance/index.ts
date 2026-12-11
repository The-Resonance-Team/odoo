// Public entry point: pure ports of Odoo 20 hr_timesheet_attendance.
// Implementation lives in lib/ and is private (packages/README.md).
// docs/diff/hr-timesheet-attendance.md maps the method.

export { formatReadGroupOrder } from './lib/attendance-report';
export { loadMenusBlacklist } from './lib/ir-ui-menu';
