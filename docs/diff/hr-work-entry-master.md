# HR work entry master data

Status of the `hr_work_entry` master-data slice: `hr.work.entry.type`, the
`res.company` extensions, the `resource.calendar` / `resource.calendar.attendance`
/ `resource.calendar.leaves` extensions, the `hr.employee` entry point and the
`odoo/tools/misc.py` duration formatter. Reference: Odoo 20.0 at
`67611077d3ee`.

The behavior lives in `packages/addon-hr-work-entry` (entry point `index.ts`,
implementation private under `lib/`). The addon tier is declared in
`.dependency-cruiser.cjs` (tier 2, a peer of `addon-hr`, above `addon-resource`
in tier 1; `hr_attendance` and `hr_holidays` depend on `hr_work_entry` in Odoo,
so this package never imports them).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

## hr.work.entry.type

Source: `odoo-old/addons/hr_work_entry/models/hr_work_entry_type.py`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_code_unicity` | `54-97` | `checkCodeUnicity` | **Ported**: duplicates inside the batch raise first (grouped by code and country, the country name or "All"), then the searched records (`code in`, `country_id in ids + False`, `id not in`) raise with the same message semantics (the exact multi-line Odoo text is not reproduced). Evidence: `tests/test_work_entry_type.py` (`test_duplicate_work_entry_type`, `test_duplicate_work_entry_type_all_countries`). |
| `_check_country_id` | `100-103` | `checkCountryId` | **Ported**: the calendars linked to the type's attendances must be in the type's country; returns the message or null. No Odoo test; derived from the source. |
| `copy_data` | `105-111` | `copyWorkEntryTypeCode` | **Ported**: a copied type gets `code` suffixed with a random 6 hex chars unless the caller passes a code. The random suffix is an input. Evidence: `tests/test_work_entry_type.py` (`test_copy_work_entry_type_generates_unique_code`, `test_copy_work_entry_type_different_countries`). |
| `_compute_resource_calendar_selectable` | `114-116` | `computeResourceCalendarSelectable` | **Ported**: selectable when `count_as == 'working_time'`. No Odoo test; derived from the source. |

## res.company

Source: `odoo-old/addons/hr_work_entry/models/res_company.py`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_default_attendance_work_entry_type` | `13-26` | `getDefaultAttendanceWorkEntryTypeId` | **Ported**: the `002.00` type of the company country (else the environment company country), else the generic attendance type. The search and the xml id resolve to inputs. No Odoo test; derived from the source. |
| `_compute_allowed_work_entry_type_ids` | `28-36` | `computeAllowedWorkEntryTypeIds` | **Ported**: the country's types when any exists, else the types without country. No Odoo test; derived from the source. Local test: `tests/company.test.ts`. |

## resource.calendar

Source: `odoo-old/addons/hr_work_entry/models/resource_calendar.py`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_reference_hours_per_day` | `23-36` | `getReferenceHoursPerDay` | **Ported**: a day holding an absence attendance is at least the full span of the day's attendances, else the average day. No Odoo test; derived from the source. Local test: `tests/calendar.test.ts`. |
| `_work_intervals_batch` | `38-68` | `removeAbsenceIntervals` | **Ported** as interval difference: the absence attendances are removed from the work intervals, only when computing leaves. The resource sets and interval engine come from `addon-resource`. Evidence: `tests/calendar.test.ts`. |
| the `@api.depends` overrides | `9-21` | - | **Out of scope**: recompute triggers, not behavior. |

## resource.calendar.attendance

Source: `odoo-old/addons/hr_work_entry/models/resource_calendar_attendance.py`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_allowed_work_entry_type_ids` | `21-31` | `computeAttendanceAllowedWorkEntryTypeIds` | **Ported**: the calendar company's country types, else the generic ones. Evidence: `tests/calendar.test.ts`. |
| `_compute_display_name` | `33-52` | `computeAttendanceDisplayName` | **Ported**: duration based names ("HH:MM hours <type>") and time ranges; without a type the base display name stays (an input). The `format_duration` port is `formatDuration` (`odoo/tools/misc.py:1627-1638`): minutes round half to even, a 60-minute carry, `-` for negative. The `format_time`/`float_to_time` presentation is an input. Evidence: `tests/calendar.test.ts`. |
| `_to_dict_fields` | `54-56` | - | **Gap**: the dict field list; no pure behavior beyond appending a key. |
| `_check_work_entry_type_id` | `58-67` | `checkAttendanceWorkEntryTypeId` | **Ported**: a calendar without company cannot hold typed attendances, and the type countries must equal the calendar country; returns the message or null. Evidence: `tests/calendar.test.ts`. |
| `_is_work_period` | `69-79` | `isWorkPeriod` | **Ported**: an absence type is not working time; no type or a working-time type defers to the base. The base result is an input. Evidence: `tests/calendar.test.ts`. |

## resource.calendar.leaves

Source: `odoo-old/addons/hr_work_entry/models/resource_calendar_leaves.py`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_work_entry_type_id` | `18-34` | `computeLeaveWorkEntryTypeIds` | **Ported**: a global leave (no resource) defaults to the `006.00` public holiday type of its country, else the generic one; a resource leave keeps its type. Evidence: `tests/calendar.test.ts`. |
| `_compute_allowed_work_entry_type_ids` | `36-47` | `computeLeaveAllowedWorkEntryTypeIds` | **Ported**: calendar company country, else leave company country, else environment company; the country types else the generic ones. Evidence: `tests/calendar.test.ts`. |
| `_copy_leave_vals` | `49-52` | `copyLeaveVals` | **Ported**: the copy keeps the work entry type. Evidence: `tests/calendar.test.ts`. |

## hr.employee

Source: `odoo-old/addons/hr_work_entry/models/hr_employee.py`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `generate_work_entries` | `13-33` | `planGenerateWorkEntries` | **Ported** as the date normalization and the selection decision: an empty recordset selects every version with contract overlap, a non-empty one its own versions. The version generation itself is the `hr.version` slice. `fields.Date.to_date` is `toDate`. Evidence: `tests/employee.test.ts`. |

## Unknown

- Runtime parity with Odoo: no differential run against a live Odoo is
  included in this slice.
- Translations: the message strings are English and not translated.
- The `_read_group` SQL of the allowed-type computes: the caller supplies the
  grouped types.
- The xml id resolution and the `sudo()` company country: inputs.
- ORM compute/store/depends wiring, the cron, the export wizard, views,
  security and DML.

## Intentional differences

- Odoo's `False` is `null` (many2one ids, numbers); ids are `bigint`.
- Searches become inputs: `checkCodeUnicity` takes the candidate and existing
  records, `computeAllowedWorkEntryTypeIds` takes the grouped types.
- Random values (the copy code suffix) are passed in.

Evidence: `odoo-old/addons/hr_work_entry/models/`,
`odoo-old/addons/hr_work_entry/tests/`, `odoo-old/odoo/tools/misc.py:1627-1638`.