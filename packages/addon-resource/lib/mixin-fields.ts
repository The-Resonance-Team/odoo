// Pure ports of the resource.mixin field resolutions.
// Source: odoo-old/addons/resource/models/resource_mixin.py (pinned 67611077d3ee)
//   company_id           :17-20
//   resource_calendar_id :21-24
//   tz                   :25-27
// The fields are related to resource_id; the company and calendar defaults
// apply while a record has no resource yet. ORM compute/inverse wiring is not
// ported.

export interface MixinCompanyValues {
  /** `resource_id.company_id`. */
  readonly resourceCompanyId: bigint | null;
  /** `self.env.company`, the field default. */
  readonly currentCompanyId: bigint | null;
}

/**
 * `company_id` (resource_mixin.py:17-20): related to the resource's company,
 * with the current company as default.
 */
export function computeMixinCompanyId(values: MixinCompanyValues): bigint | null {
  return values.resourceCompanyId ?? values.currentCompanyId;
}

export interface MixinCalendarValues {
  /** `resource_id.calendar_id`. */
  readonly resourceCalendarId: bigint | null;
  /** `self.env.company.resource_calendar_id`, the field default. */
  readonly companyCalendarId: bigint | null;
}

/**
 * `resource_calendar_id` (resource_mixin.py:21-24): related to the resource's
 * calendar, with the company calendar as default.
 */
export function computeMixinResourceCalendarId(values: MixinCalendarValues): bigint | null {
  return values.resourceCalendarId ?? values.companyCalendarId;
}

export interface MixinTzValues {
  /** `resource_id.tz`. */
  readonly resourceTz: string | null;
  /** The timezone resolved for a newly created resource (`create`, :39). */
  readonly fallbackTz: string | null;
}

/**
 * `tz` (resource_mixin.py:25-27): related to the resource's timezone. A new
 * resource's timezone comes from the values or the company, see
 * `resolveMixinTz`; the field itself declares no default.
 */
export function computeMixinTz(values: MixinTzValues): string | null {
  return values.resourceTz || values.fallbackTz || null;
}
