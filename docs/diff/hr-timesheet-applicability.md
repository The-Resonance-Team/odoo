# HR timesheet applicability and employee/project helpers

## Scope and status

This slice ports the pure parts of the `hr_timesheet` extension of
`account.analytic.applicability`, `hr.employee`, `project.project` and
`account.analytic.line.calendar.employee`. The code lives in
`packages/addon-hr-timesheet` (entry point `index.ts`, implementation private
under `lib/`), which depends on `addon-uom` for Odoo's `float_round`. The
addon tier is declared in `.dependency-cruiser.cjs` (tier 4, a peer of
`addon-project` and `addon-hr-expense`, above `addon-account` in tier 3).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. "Ported" means the pure body is in `addon-hr-timesheet` and
unit-tested against plain values; it does not mean the ORM wiring, the
database query, the translations or the views are ported. No differential run
against an Odoo registry was made. Where the source behavior is not exercised
by an Odoo test, the case is derived from the source and marked as such.

Out of scope, per the ticket: the settings toggles (`res_config_settings.py`),
the employee departure hook (`hr_employee_departure.py`) and ORM/DML
(`create`, `write`, `unlink`, `ondelete`, searches, read groups, actions).

## analytic_applicability

The `hr_timesheet` file only adds the `timesheet` business domain to the
selection (`analytic_applicability.py:10-15`); the decisions live in the base
`analytic` module.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `business_domain` selection addition | `hr_timesheet/analytic_applicability.py:10-15` | `TIMESHEET_BUSINESS_DOMAIN` | **Ported** as the constant `'timesheet'`. The cascade delete of plans is an ORM ondelete and is not ported. |
| `account.analytic.applicability` fields | `analytic_plan.py:445-477` | `ApplicabilityRule`, `Applicability` | **Ported** as value types: business domain, applicability and company id. |
| `_get_score` | `analytic_plan.py:486-495` | `getApplicabilityScore` | **Ported**: company match 0.5, business-domain match 1, mismatch -1, no business domain returns only the company weight. Evidence: `analytic/tests/test_plan_operations.py:113-150` (company-scoped rule) and `analytic/tests/test_analytic_account.py:55-81`. |
| `_get_applicability` | `analytic_plan.py:244-266` | `getApplicability` | **Ported**: rules of another company are skipped, the best score must strictly beat the 0.5 baseline, else the plan default; an `applicability` in the context short-circuits. Evidence: `test_analytic_account.py:44-81`, `hr_timesheet/tests/test_timesheet.py:811-822` (mandatory timesheet plan). |
| `get_relevant_plans` | `analytic_plan.py:211-242` | `getRelevantPlans` | **Ported** for the applicability decision: root plans with accounts and not unavailable, plus forced root plans of existing accounts as optional, sorted by sequence and deduplicated. The ORM cache, `browse().exists().mapped('root_plan_id')` and the presentation fields (`name`, `color`, `column_name`, `all_account_count`) stay in the caller. Evidence: `test_analytic_account.py:44-81`. |

Unknown: the cache keyed by kwargs (`get_relevant_plans`), the company
dependent `default_applicability` storage and the plan column names.

## hr_employee

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_has_timesheet` | `hr_employee.py:15-30` | `computeHasTimesheet` | **Ported** for the decision: the EXISTS result is an input map keyed by origin id and a missing origin reads false. The SQL query is a gap (ORM/read). |
| `_compute_display_name` | `hr_employee.py:32-50` | `computeEmployeeDisplayName` | **Ported**: with several allowed companies, a user with more than one employee gets the company appended. The read group counts are inputs. No Odoo test; derived from the source. |
| `action_unlink_wizard` | `hr_employee.py:52-68` | `checkEmployeeUnlinkAllowed` | **Ported** as the refusal check: without the approver group, a timesheeted employee with no active employee is refused. The wizard creation and the action dictionary are out of scope. Evidence: `tests/test_employee_delete_wizard.py:17-58`. |
| `action_timesheet_from_employee` | `hr_employee.py:70-74` | `computeTimesheetActionCreate` | **Ported** as the `create` flag: context `create` defaults to true and is and-ed with `active`. The action XML lookup is out of scope. |

## project_project

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_encode_uom_in_days` | `project_project.py:40-41` | `computeEncodeUomInDays` | **Ported**: the company timesheet unit is the day unit. Evidence: `tests/test_timesheet.py:879-896`. |
| `_compute_timesheet_encode_uom_id` | `project_project.py:43-47` | `computeTimesheetEncodeUomId` | **Ported**: project company unit, else environment company unit. Evidence: `tests/test_timesheet.py:660-690`. |
| `_compute_allow_timesheets` | `project_project.py:49-52` | `computeAllowTimesheets` | **Ported**: a saved project without an analytic account is forced to false; other projects keep their value (default true, readonly false). Evidence: `tests/test_project_project.py:10-67` and `tests/test_project_template.py:5-65` pass `allow_timesheets` through `create`; the forced-False branch (`_origin` without an analytic account) is covered by `tests/project-timesheet.test.ts` (`computeAllowTimesheets`). |
| `_compute_is_internal_project` | `project_project.py:54-57` | `computeIsInternalProject` | **Ported** by id; a new record never equals the company internal project. |
| `_search_is_internal_project` | `project_project.py:59-69` | - | **Gap**: search SQL (`Company._search(...).subselect`). Only the `in`/`not in` operator guard is pure. |
| `_compute_remaining_hours` | `project_project.py:71-82` | `computeRemainingHours` | **Ported**: effective hours are the timesheet sum with Python round at 2 digits, the remainder can go negative and flags overtime. The read group sum is an input. Evidence: `tests/test_timesheet.py:1177-1215`. |
| `_compute_timesheet_stat_values` | `project_project.py:84-120` | `computeTimesheetStatValues` | **Ported**: allocated time in the encoding unit, rounded success rate, effective/allocated label and the above-100% extra time and rate. The UoM names/factors are inputs and the English format strings are not translated. No Odoo test; derived from the source. |
| `_search_is_project_overtime` | `project_project.py:122-137` | - | **Gap**: search SQL. |
| `_check_allow_timesheet` | `project_project.py:139-147` | `checkAllowTimesheet` | **Ported** as the message: a non-template project with timesheets needs an analytic account. Resolving the project plan name is the caller's. |
| `_compute_total_timesheet_time` | `project_project.py:149-170` | `computeTotalTimesheetTime` | **Ported**: each row is brought to the reference unit (its UoM factor or the project's, raw when encoding in days), divided by the encoding factor and rounded with Odoo's `float_round` at 2 digits. Evidence: `tests/test_project_project.py:73-90`, `tests/test_timesheet.py:556-600,660-690`. |
| `_compute_display_name` | `project_project.py:204-213` | `computeProjectDisplayName` | **Ported**: with several allowed companies an internal project gets the company appended. No Odoo test; derived from the source. |
| `_get_processed_analytic_account_vals` | `project_project.py:252-266` | `selectAnalyticAccountVals` | **Ported**: values that enable timesheets with no account and no template; a dict value wins over the default even when falsy. The selected dicts are returned by identity so the caller can write the created account id. |
| `_toggle_template_mode` | `project_project.py:278-281` | `needsAnalyticAccountOnTemplateToggle` | **Ported** as the condition; creating the account is out of scope. Evidence: `tests/test_project_template.py:50-65`. |
| `action_print_timesheets`, `action_project_timesheets`, `action_view_tasks` | `project_project.py:172-183,246-250,272-276` | - | **Out of scope**: actions and report/context plumbing. |
| `create`, `write`, `_init_data_analytic_account`, `_unlink_except_contains_entries` | `project_project.py:185-202,215-235` | - | **Out of scope**: ORM writes, ondelete and the RedirectWarning. |
| `get_create_edit_project_ids` | `project_project.py:237-239` | - | **Out of scope**: returns an empty list, no behavior to port. |
| `_convert_project_uom_to_timesheet_encode_uom` | `project_project.py:241-244` | - | **Gap**: has no caller in Odoo 20; the UoM conversion itself is `addon-uom`'s `computeQuantity`. |

## account_analytic_line_calendar_employee

| Odoo 20 field/method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `user_id`, `employee_id`, `checked`, `active` defaults | `account_analytic_line_calendar_employee.py:9-12` | `resolveCalendarEmployeeFilter` | **Ported** as fallbacks: a missing user is the current user, a missing checked/active flag is true, an explicit false is kept. The view (`account_analytic_line_views.xml:345`) writes these personal filter rows. |
| Web calendar filter fallbacks (`makeFilterRecord`, `makeFilterUser`) | `web/static/src/views/calendar/calendar_model.js:1105-1157` | - | **Out of scope**: web client behavior, not part of the named model. |

## Evidence

- Odoo 20 at `67611077d3ee`:
  `addons/hr_timesheet/models/analytic_applicability.py:10-15`,
  `hr_employee.py:15-74`,
  `project_project.py:40-281`,
  `account_analytic_line_calendar_employee.py:9-12`;
  `addons/analytic/models/analytic_plan.py:66-99,211-266,445-495`.
- Odoo tests: `addons/analytic/tests/test_analytic_account.py:44-81`,
  `addons/analytic/tests/test_plan_operations.py:113-150`,
  `addons/hr_timesheet/tests/test_timesheet.py:556-600,660-690,811-822,879-896,1176-1210`,
  `addons/hr_timesheet/tests/test_project_project.py:10-90`,
  `addons/hr_timesheet/tests/test_project_template.py:5-65`,
  `addons/hr_timesheet/tests/test_employee_delete_wizard.py:17-58`.
- Rewrite tests: `packages/addon-hr-timesheet/tests/`.