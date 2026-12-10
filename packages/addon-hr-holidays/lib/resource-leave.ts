// Public (global) versus private (resource-specific) leaves.
// Source: odoo-old/addons/resource/models/resource_calendar.py:587-590
// ("Public leave don't have a resource_id") and :604-612 (a resource gets its
// own leaves plus the global ones), and
// odoo-old/addons/hr_holidays/models/resource_calendar_leaves.py:63-73
// (only global leaves are the company's public holidays). Pinned 67611077d3ee.

export interface ResourceLeaveValues {
  /** `resource.calendar.leaves.resource_id`; empty for a public leave. */
  readonly resourceId: bigint | null;
}

/** A public leave is global: it has no resource (:588). */
export function isPublicLeave(leave: ResourceLeaveValues): boolean {
  return leave.resourceId == null;
}

/** A private leave belongs to one resource (:589-590, :604-611). */
export function isPrivateLeave(leave: ResourceLeaveValues): boolean {
  return leave.resourceId != null;
}
