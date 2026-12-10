# Resource mixin and resource core

## Scope

Odoo 20 `resource.mixin` and `resource.resource` provide the resource
plumbing of the addons: the mixin mirrors its resource's company, working
hours and timezone; the resource holds the calendar, the timezone default and
the hours read through the calendar relation; `resource.calendar` derives the
weekly/daily hours from attendances.

The rewrite's storage already exists (`packages/pkg-db/prisma/models/resource/resource.prisma`
and `sidecars.prisma`): `ResourceCalendar`, `ResourceCalendarAttendance`,
`ResourceCalendarLeaves`, `ResourceResource` and the `CompanyResource` sidecar.
Storage is not behavior. This slice adds the pure behavior in
`packages/addon-resource`: one root entry point,
`packages/addon-resource/index.ts`, with `lib/` private. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-resource` sits in tier 1 with `addon-base`/`addon-uom`, below `addon-hr`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/resource/models/resource_mixin.py`,
`resource_resource.py` and, for the hours they read, `resource_calendar.py`
unless stated otherwise).

"Ported" means the pure body is in `addon-resource` and unit-tested; it does
not mean the ORM wiring is ported.

## Method mapping

### `resource.mixin` (`resource_mixin.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fields `resource_id`, `company_id`, `resource_calendar_id`, `tz` | `14-27` | `computeMixinCompanyId`, `computeMixinResourceCalendarId`, `computeMixinTz` | **Partially ported**: the related/default value resolution (resource company, resource calendar, company calendar default, timezone mirror and fallback). The ORM related/inverse/store wiring and the `resource_id` field itself are not ported. |
| `create` | `29-51` | `planMixinCreate`, `prepareResourceValues`, `resolveMixinTz`, `resolveExistingResourceTz` | **Partially ported**: the resource values (name, tz, company, calendar) and the timezone decisions are pure and verified. Creating the resources and assigning their ids (`:45-50`) is DML and out of scope. |
| `_prepare_resource_values` | `53-63` | `prepareResourceValues` | **Ported**, verified for the name, truthy tz/company/calendar only, the current-company default and an explicitly falsy company. |
| `copy_data` | `65-80` | `mapResourceCopyDefaults`, `applyCopiedResources` | **Partially ported**: the default mapping and the copied-resource value forwarding are pure and verified. The `copy` DML is out of scope. |
| `_get_calendars` | `82-91` | `getCalendars` | **Ported** for the base implementation: record id to calendar id; `date_from` is ignored (hr overrides it). |
| `_get_hours_per_week_batch` | `93-99` | `getHoursPerWeekBatch` | **Ported**, including the 0 of a missing calendar (an empty many2one Float). |
| `_get_hours_per_day_batch` | `101-107` | `getHoursPerDayBatch` | **Ported**, including the 0 of a missing calendar. |
| `_get_work_days_data_batch` | `109-151` | `groupRecordIdsByCalendar`, `mapResourceResultsToRecords` | **Partially ported**: calendar grouping and the resource-to-record result conversion are pure and verified. The calendar interval computation (`_work_intervals_batch`, `_attendance_intervals_batch`, `_get_attendance_intervals_days_data`) is a gap. |
| `_get_leave_days_data_batch` | `153-202` | `groupRecordIdsByCalendar`, `mapResourceResultsToRecords` | **Out of scope**: leave workflow (ticket). The generic grouping and result helpers it shares are ported. |
| `_adjust_to_calendar` | `204-216` | none | **Gap**: delegates to `resource.resource._adjust_to_calendar`, which needs `resource.calendar._get_closest_work_time` (not ported). |
| `_list_work_time_per_day` | `218-252` | `groupRecordIdsByCalendar` | **Partially ported**: the calendar grouping is pure and verified. The work-interval computation and the per-day summary (timezone-local dates) are a gap. |

### `resource.resource` (`resource_resource.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `default_get` | `23-29` | `computeResourceDefaultGetCalendar` | **Ported**, verified for a provided calendar, the company fallback, no company and a company without calendar. |
| `_default_color` | `31-32` | none | **Out of scope**: random default (`randint(1, 11)`). |
| fields | `34-65` | `computeResourceTzDefault`, `computeResourceHours`, `matchesCalendarCompanyDomain`, `checkTimeEfficiency` | **Partially ported**: the tz default fallback, the calendar-related hours, the calendar company domain and the time-efficiency constraint. Schema and user-related fields (`user_id`, avatar, share, email, phone), `active`, `name`, `company_id`, `resource_type`, `color` are storage/ORM or user hooks and out of scope. |
| `_check_time_efficiency` | `67-70` | `checkTimeEfficiency` | **Ported**, verified for positive, zero, negative and NaN values. |
| `_compute_avatar_128` | `72-75` | none | **Out of scope**: user/avatar hook. |
| `create` | `77-87` | `computeResourceCreateValues` | **Partially ported**: the calendar fallback (only when the key is absent) and the user/company timezone fallback are pure and verified. The DML is out of scope. |
| `write` | `89-98` | none | **Out of scope**: DML and `convert_to_write`. |
| `_onchange_company_id` | `100-107` | `computeCompanyOnchangeCalendar` | **Ported** as the decision, verified for the context default, the company calendar and no company. The onchange transport is out. |
| `_onchange_user_id` | `109-112` | `computeUserOnchangeTz` | **Ported** as the decision, verified for a user, a user without tz and no user. The user hook is an input. |
| `_get_work_interval` | `114-117` | none | **Out of scope**: deprecated alias to `_adjust_to_calendar`, itself a gap. |
| `_adjust_to_calendar` | `119-161` | none | **Gap**: needs `resource.calendar._get_closest_work_time` and the timezone conversions of the calendar interval API. |
| `_get_unavailable_intervals` | `163-190` | none | **Gap**: needs `resource.calendar._unavailable_intervals_batch`. |
| `_get_calendars_validity_within_period` | `192-216` | `getCalendarsWithinPeriod` | **Partially ported**: the resource-to-calendar mapping and the default-company/current-company fallback for an empty recordset are pure and verified. The `Intervals` validity values are a gap. |
| `_get_valid_work_intervals` | `218-266` | none | **Gap**: needs the calendar work-interval machinery. |
| `_is_fully_flexible` | `268-272` | `isFullyFlexible` | **Ported**, verified for a flexible calendar with and without hours targets, a fixed calendar and an unset calendar. |
| `_get_calendar_data_at` | `274-288` | `getCalendarDataAt` | **Ported** for the base implementation; `date_target`/`tz` are unused (hr overrides them). |
| `_is_flexible` | `290-294` | `isFlexible` | **Ported**. |
| `_get_flexible_resources_default_work_intervals` | `296-328` | none | **Gap**: `Intervals` and zoned whole-day ranges. |
| `_get_flexible_resources_calendars_validity_within_period` | `330-346` | none | **Gap**: depends on the previous method. |
| `_format_leave` | `348-366` | none | **Out of scope**: leave workflow. |
| `_get_flexible_resource_valid_work_intervals` | `368-478` | none | **Gap**: depends on the flexible calendar interval and leave helpers. |
| `_get_flexible_resource_work_hours` | `480-531` | none | **Gap**: pure arithmetic, but it consumes the flexible budgets of the previous method. |
| `_get_resources_per_tz` | `533-540` | `groupResourcesByTz` | **Ported**: grouping in first-appearance order, keyed by the canonical timezone name. |

### `resource.calendar` hours (`resource_calendar.py`)

These calendars are the source of the hours the resource fields read; only
the hour computes and the hours check are ported here.

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_flexible` | `105-110` | `isFlexible` | **Ported**. |
| `_is_fully_flexible` | `112-117` | `isFullyFlexible` | **Ported**. |
| `_compute_full_time_required_hours` | `199-207` | `computeFullTimeRequiredHours` | **Ported**, verified with the reference calendar, the company calendar, no company calendar and an existing reference with 0 hours. |
| `_compute_days_per_week` | `222-232` | `computeDaysPerWeek` | **Ported**, verified for distinct days, duplicates, non-work attendances and non-fixed calendars keeping their value. |
| `_compute_hours_per_day` | `234-237` | `computeHoursPerDay` | **Ported**, verified with the Odoo test values 8, 6, 7.5 and the zero-days guard. |
| `_compute_hours_per_week` | `239-247` | `computeHoursPerWeek` | **Ported**, verified for summed and split attendances, non-work attendances and non-fixed calendars keeping their value. |
| `_verify_hours` | `257-265` | `checkCalendarHours` | **Ported**, verified for fixed calendars being skipped, both bounds, both messages and the weekly check first. |
| other calendar methods | `1-1165` | none | **Out of scope**: this slice only ports the hours the resource fields read; attendances, leaves, intervals and planning stay for the calendar slices. |

## Verified versus unknown

**Verified** by `packages/addon-resource/tests/` (119 tests across six files):
the listed pure cases of mixin field resolution, resource values and create
planning, copy default mapping, calendar reads, hours per day/week from the
calendar, batch grouping and result conversion, resource defaults (calendar and
timezone fallbacks), company/user onchange decisions, flexibility predicates,
timezone grouping, calendar validity mapping and the time-efficiency check.
Expected values are transcribed from the Odoo source; the cases also follow
`addons/resource/tests/test_resource_calendar.py:302-356` and
`addons/test_resource/tests/test_resource.py:14-43`. No differential run
against a live Odoo is included in this slice.

**Unknown**: ORM compute/store/related/inverse wiring and recompute triggers,
multi-record recordsets and assignment order, context and company-dependent
values, the `resource.mixin` `resource_id` field, translated labels and
messages, the actual `ZoneInfo` equality beyond canonical names, SQL
constraint enforcement beyond the modelled values, access rules, DML side
effects, mail/chatter, the leave workflow and every calendar interval method.

Evidence: `odoo-old/addons/resource/models/{resource_mixin,resource_resource,resource_calendar,resource_calendar_attendance}.py`,
`odoo-old/addons/resource/tests/test_resource_calendar.py`,
`odoo-old/addons/test_resource/tests/test_resource.py`,
`packages/pkg-db/prisma/models/resource/` and the tests under
`packages/addon-resource/tests/`.

## Intentional differences

- Odoo's empty recordset or `False` many2one is `null`; ids are opaque
  `bigint` values.
- Checks return a message instead of raising `ValidationError`; the messages
  are Odoo's English literals.
- `computeDaysPerWeek`/`computeHoursPerWeek` take the current value and return
  it for non-fixed calendars, instead of leaving the ORM cache untouched.
- `groupResourcesByTz` keys by the canonical timezone name; Odoo keys by
  `ZoneInfo` objects, whose equality is the zone identity.
- `getCalendarsWithinPeriod` returns the calendar mapping only; the `Intervals`
  validity values are not represented.
