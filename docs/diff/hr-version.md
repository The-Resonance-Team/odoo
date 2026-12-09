# HR version behavior

Pure `hr.version` ports live in `packages/addon-hr/lib/` and are exported
from `@odoo/addon-hr`. The functions take plain values: no ORM, recordset,
database, context or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`odoo/addons/hr/models/hr_version.py` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a
running Odoo.

## Storage

`HrVersion` storage exists in `pkg-db`
(`packages/pkg-db/prisma/models/hr/hr.prisma`). Its SQL constraints are
already in the `t08_hr__hr` migration: the unique active
`(employee_id, date_version)` index, `contract_date_end IS NULL OR
contract_date_start IS NOT NULL`, and `wage >= 0`. This slice ports the
Python-level date and overlap constraint, not the SQL ones.

## Method mapping

Status is per method, not general parity. "Ported" means the pure part is in
`addon-hr`; the ORM triggers that call it stay in the caller.

| Odoo 20 `hr.version` method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_company_id` | `202-205` | `computeVersionCompanyId` | **Ported**: an employee version takes the employee company, a contract template keeps its company. Evidence: `tests/version-company.test.ts` (derived from the source; no Odoo unit test covers it). |
| `_compute_address_id` | `208-214` | none | **Gap**: needs the work-location address and `_get_default_address_id` (partner address lookup). |
| `_compute_work_location_id` | `217-227` | none | **Gap**: searches office work locations in the company hierarchy and needs access rights. The company-hierarchy predicate is pure, but the search/assignment is the behavior. |
| `_compute_job_title`, `_inverse_job_title`, `_compute_is_custom_job_title` | `230-243` | none | **Out of scope**: job-title display, not in this slice. |
| `_compute_allowed_country_state_ids` | `246-253` | none | **Out of scope**: country-state selection. |
| `_check_dates` | `256-294` | `checkVersionDates` | **Ported**: start-before-end ordering and contract overlap across an employee's versions, including the identical-period allowance and archived-version handling. Odoo raises the first error; the port returns its message and the caller loops. Evidence: `tests/version-dates.test.ts` (Odoo cases `test_dates_constraints` and `test_contracts_no_overlap`). |
| `check_contract_finished` | `296-302` | `checkContractFinished` | **Ported**: an open-ended contract must be closed before a new one. Evidence: `tests/version-dates.test.ts`. |
| `create`, `write`, `_unlink_except_last_version` | `305-436` | none | **Out of scope**: ORM/DML, tracking, mail and contract-date synchronization. |
| `_get_version_update_log_message`, `_track_on_employees` | `439-482` | none | **Out of scope**: chatter tracking and localized date formatting. |
| `get_record_default_action` | `484-508` | none | **Out of scope**: UI action. |
| `_compute_display_name` | `512-514` | none | **Out of scope**: Babel locale formatting. |
| `_compute_is_current` | `517-520` | `computeVersionPeriodState().isCurrent` | **Ported**: start <= today and (no end or end >= today). Evidence: `tests/version-dates.test.ts` (Odoo case `test_is_current_after_a_new_version`). |
| `_compute_is_past` | `523-526` | `computeVersionPeriodState().isPast` | **Ported**: an end date strictly before today. Evidence: `tests/version-dates.test.ts`. |
| `_compute_is_future` | `529-532` | `computeVersionPeriodState().isFuture` | **Ported**: a start date strictly after today. Evidence: `tests/version-dates.test.ts`. |
| `_compute_is_in_contract` | `534-536` | `isInContract` | **Ported**: the wrapper only assigns `_is_in_contract()`. |
| `_is_in_contract` | `538-555` | `isInContract` | **Ported**: checks the version's own `date_start`/`date_end` against the date, requires a contract start. Odoo defaults the date to context today; the caller passes it. Evidence: `tests/version-dates.test.ts` (Odoo case `test_in_out_contract`). |
| `_is_flexible`, `_is_fully_flexible` | `557-571` | none | **Out of scope**: resource calendar behavior. |
| `_is_overlapping_period` | `573-589` | `isOverlappingPeriod` | **Ported**: inclusive overlap of the version period with the given period, bounded by `date_end` (not the contract end), false without a contract start or a period bound. Evidence: `tests/version-dates.test.ts`. |
| `_get_reference_calendar` | `591-604` | none | **Out of scope**: resource calendar. |
| `_get_whitelist_fields_from_template`, `get_values_from_contract_template` | `607-641` | none | **Out of scope**: contract templates and `copy_data`. |
| `_get_contract_wage` | `643-652` | `getContractWage` | **Ported**: the wage value, 0 for an empty recordset, False when unset. The field-name override seam is `getContractWageField`. Evidence: `tests/version-wage.test.ts`. |
| `_get_contract_wage_field` | `654-662` | `getContractWageField` | **Ported**: returns `'wage'`; hr_payroll and localizations override it. Evidence: `tests/version-wage.test.ts`. |
| `_get_normalized_wage` | `664-680` | `getNormalizedWage` | **Ported**: `wage * 12 / 52 / hours_per_week` with a calendar, 0 without hours, the wage as is without a calendar. Evidence: `tests/version-wage.test.ts`. |
| `_get_valid_employee_for_user` | `682-701` | none | **Out of scope**: user/company employee search. |
| `_compute_part_of_department`, `_search_part_of_department` | `705-728` | none | **Out of scope**: department hierarchy and search. |
| `_compute_structure_type_id` | `731-746` | none | **Out of scope**: payroll structure search. |
| `_compute_km_home_work`, `_inverse_km_home_work` | `749-755` | none | **Out of scope**: home-work distance unit conversion. |
| `_compute_dates` | `760-793` | `computeVersionDates` | **Ported**: `date_start = max(date_version, contract_date_start)` or `date_version`; `date_end` is the day before the next active version, capped by the contract end, and the contract end without a next version. The search is the caller's; employee version dates are an input. Evidence: `tests/version-dates.test.ts`. |
| `_search_start_date`, `_search_end_date` | `795-860` | none | **Out of scope**: ORM search domains and SQL. |
| `_get_marital_status_selection` | `863-870` | none | **Out of scope**: translated selection. |
| `_get_current_versions_domain` | `873-888` | none | **Out of scope**: ORM domain. |
| `_inverse_resource_calendar_id` | `890-900` | none | **Out of scope**: resource calendar write. |
| `_get_salary_costs_factor` | `902-911` | `getSalaryCostsFactor` | **Ported**: 12, the monthly-to-yearly factor. hr_payroll and localizations override it. Evidence: `tests/version-wage.test.ts`. |
| `_is_struct_from_country` | `913-921` | none | **Out of scope**: salary structure country. |
| `_get_tz`, `_get_resources_per_tz` | `923-944` | none | **Out of scope**: timezone and resource grouping. |
| `_get_field_block_start_date` | `946-979` | none | **Out of scope**: continuity across versions, not in this slice. |
| `_has_work_hours_between_versions` | `981-1005` | none | **Out of scope**: resource calendar work hours. |
| `_is_continuous_with` | `1007-1019` | none | **Out of scope**: extension hook for localizations. |
| `action_open_version`, `action_open_version_form_view` | `1021-1046` | none | **Out of scope**: UI actions. |

## Intentional differences

- Dates are ISO `YYYY-MM-DD` strings, the pkg-tax/account convention; Odoo
  values are `datetime.date`. Open bounds are `null` where Odoo uses
  `False`, and `date.max` internally where Odoo compares against it.
- Constraint functions return Odoo's message instead of raising
  `ValidationError`; the caller decides how to report it and loops over
  records.
- Messages are English and untranslated (`env._` is not ported). Dates in the
  ordering message are the ISO form Python's `%s` produces.
- Ids are `bigint`. The caller resolves records, employee display names and
  context values such as today.
- Odoo iterates a recordset; the port takes plain value lists and preserves
  their order.

## Verified versus unknown

**Verified** by `packages/addon-hr/tests/` (51 tests, 65 expects across 4
files): date start/end for contract and no-contract versions, next-version
capping and open ends; current/past/future state including the inclusive
bounds; in-contract checks over permanent and fixed-term contracts; overlap
periods with open ends and the `date_end`-only bound; date ordering,
overlap, adjacency, identical periods, archived versions, open-ended
contracts, same-call versions and employee separation; contract-finished
checks; wage read and normalization with and without a calendar; and company
inheritance from the employee.

**Unknown**: ORM compute/store/depends wiring and recompute triggers, context
values (timezone for `context_today`, `active_test`, allowed companies),
access rights and record rules, translated messages, multi-record
`_read_group` ordering (which overlap Odoo reports first is unspecified), the
behavior of the SQL constraints beyond their definitions, and a differential
comparison against a running Odoo. Payroll rules, contracts from other
modules and mail are not ported (ticket scope).
