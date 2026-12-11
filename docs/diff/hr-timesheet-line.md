# HR timesheet line core

## Scope

Odoo 20 `account.analytic.line` is the analytic line; in `hr_timesheet` it
becomes a timesheet line. This slice ports the pure computes and the pure unit
helpers of `addons/hr_timesheet/models/account_analytic_line.py`: the display
name, the calendar display name, the readonly flag, the encoding UoM, the
partner/project/task/user/department propagation and the message partners, plus
the hours-to-days conversion, the hourly cost, the default user and the amount
split field.

The rewrite's storage already exists (`packages/pkg-db`,
`AccountAnalyticLine` with `AccountAnalyticLineHrTimesheet`). Storage is not
behavior. This slice adds the pure behavior in
`packages/addon-hr-timesheet`: one root entry point,
`packages/addon-hr-timesheet/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-hr-timesheet` sits in tier 4 with
`addon-sale`, `addon-purchase`, `addon-project` and `addon-hr-expense`, above
`addon-uom` (tier 1). It reuses `addon-uom` for the UoM conversion.

Out of scope: the SQL grouping (`_read_group`), the account move link
(`_timesheet_postprocess_values`, `_compute_partner_id`'s base compute), the
mail/chatter machinery behind `message_partner_ids`, and ORM/DML
(`default_get`, `create`, `write`, inverses, onchange, searches).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/hr_timesheet/models/account_analytic_line.py` unless
stated otherwise.

"Ported" means the pure body is in `addon-hr-timesheet` and unit-tested; it
does not mean the ORM wiring is ported.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_message_partner_ids` | `98-100` | `computeMessagePartnerIds` | **Ported**: the line follows its task's message partners; no task gives the empty set. No Odoo test covers it; cases derive from the source. |
| `_compute_display_name` | `103-109` | `computeDisplayName` | **Ported**: "project - task", the project alone without a task, and the analytic base name without a project. Evidence: `tests/test_timesheet.py:439-446` (`test_compute_display_name`, "Test Project - Test Task"). |
| `_is_readonly` | `112-115` | input `lineIsReadonly` | **Not ported as behavior**: the base returns false and other modules override it (`project_timesheet_holidays` returns true for holiday lines). It is an input to the readonly compute. |
| `_compute_readonly_timesheet` | `117-125` | `computeReadonlyTimesheet` | **Ported**: a non-internal user gets no writable line; an internal user follows each line's `_is_readonly()`. No Odoo test covers it; cases derive from the source. |
| `_compute_encoding_uom_id` | `132-134` | `computeEncodingUomId` | **Ported**: the company `timesheet_encode_uom_id`. No Odoo test covers it directly; `test_uom_change_timesheet` reads the project's encoding UoM. |
| `_compute_partner_id` | `137-141` | `computePartnerId` | **Ported** after `super()`: with a project, the task partner else the project partner; the base result (account move line partner or current partner) is an input. Evidence: `tests/test_timesheet.py:142-185` (`test_log_timesheet`) and `:375-394` (`test_recompute_partner_from_task_customer_change`). |
| `_compute_project_id` | `144-148` | `computeProjectId` | **Ported**: the line follows the task's project; an unset task project or a matching project is kept. Evidence: `tests/test_timesheet.py:396-437` (`test_task_with_timesheet_project_change`). |
| `_compute_task_id` | `151-152` | `computeTaskId` | **Ported**: a line without a project loses its task. No Odoo test covers it; cases derive from the source. |
| `_compute_user_id` | `163-165` | `computeUserId` | **Ported**: the employee's user when there is an employee (empty when the employee has no user), else the default user. Evidence: `tests/test_timesheet.py:748-761` (`test_timesheet_update_user_on_employee`). |
| `_compute_department_id` | `168-169` | `computeDepartmentId` | **Ported**: the employee's department. No direct Odoo test; `tests/test_timesheet.py:210-212` searches on `employee_id.department_id`. |
| `_compute_calendar_display_name` | `172-205` | `computeCalendarDisplayName` | **Ported**: empty without a project; in the day encoding the rounded day count from `_get_timesheet_time_day`; otherwise hours and minutes from Python `round()` and `divmod` on the absolute minutes, with a minus sign for a negative amount. Evidence: `tests/test_timesheet.py:879-896` (`test_calendar_display_name`, "1h", "1h30", "1d", "1.5d"). |
| `_split_amount_fname` | `485-488` | `splitAmountFname` | **Ported**: `unit_amount` on a timesheet line, else the analytic base `amount` (`addons/analytic/models/analytic_line.py:298`). No Odoo test covers it directly; `test_split_analytic_dynamic_update` exercises the split. |
| `_is_timesheet_encode_uom_day` | `490-492` | `isTimesheetEncodeUomDay` | **Ported**: the company UoM equals `uom.product_uom_day`. No Odoo test covers it; cases derive from the source. |
| `_is_updatable_timesheet` | `494-495` | `isUpdatableTimesheet` | **Ported**: the base line is updatable. No Odoo test covers it; cases derive from the source. |
| `_convert_hours_to_days` | `498-501` | `convertHoursToDays` | **Ported**: `_compute_quantity` at the Product Unit precision (rounds UP), then Python `round(..., 2)`. Evidence: `tests/test_timesheet.py:652-689` (`test_uom_change_timesheet`, 8 hours = 1 day) and `:879-896` (8 hours = 1 day, 12 hours = 1.5 days). |
| `_get_timesheet_time_day` | `503-504` | `getTimesheetTimeDay` | **Ported**: the same conversion on `unit_amount`. Evidence: `tests/test_timesheet.py:879-896`. |
| `_hourly_cost` | `506-508` | `hourlyCost` | **Ported**: `employee_id.hourly_cost or 0.0` (an unset or zero cost is 0). No Odoo test covers it; cases derive from the source. |
| `_default_user` | `516-517` | `defaultUser` | **Ported**: the context user when set, else the environment user. No Odoo test covers it directly. |

### Out of scope methods

| Odoo 20 method | Source | Reason |
| --- | --- | --- |
| `_get_favorite_project_id_domain`, `_get_favorite_project_id` | `17-35` | Search and domain; the rows are the caller's. |
| `default_get` | `38-52` | ORM defaults and searches. |
| `_domain_project_id`, `_domain_employee_id` | `54-68` | Access-group domains for the UI. |
| `_search_message_partner_ids` | `85-96` | SQL search over `mail.followers`. |
| `_inverse_project_id` | `127-130` | Inverse write. |
| `_onchange_project_id` | `155-160` | UI onchange. |
| `_check_can_write`, `_check_can_create` | `207-220` | Access rules. |
| `create`, `write` | `222-393` | ORM/DML, company/employee resolution, postprocessing. |
| `get_views` | `395-410` | UI views. |
| `_timesheet_get_portal_domain` | `412-424` | Access domain. |
| `_timesheet_preprocess_get_accounts` | `426-442` | Analytic plan validation and account values. |
| `_timesheet_postprocess`, `_timesheet_postprocess_values` | `444-483` | Writes, the hourly cost conversion and the account move link. |
| `_get_report_base_filename` | `510-514` | Report label. |
| `_ensure_uom_hours` | `520-534` | Data creation. |
| `_show_portal_timesheets`, `action_open_timesheet_view_portal` | `536-551` | Portal UI. |
| `get_unusual_days`, `get_import_templates` | `553-563` | Resource calendar and import UI. |

## Verified versus unknown

**Verified** by `packages/addon-hr-timesheet/tests/` (38 tests across two
files): the hours-to-days conversion at the Product Unit precision with the
Python round (8h = 1d, 12h = 1.5d, 1h = 0.13d, 1.5h = 0.19d, 4h = 0.5d, 0h = 0),
the hourly cost fallback, the default user, the amount split field, the day
encoding comparison, the updatability flag, the display name (project and task,
project only, name only), the calendar display name in hours and days
(including negative and sub-hour amounts and the empty no-project case), the
readonly flag for internal and portal users, the encoding UoM, the
partner/project/task/user/department propagation and the message partners.
Expected values are transcribed from the Odoo source; the UoM, partner,
project, user, display-name and calendar cases also follow the cited Odoo
tests. No differential run against a live Odoo is included in this slice.

**Unknown**:

- Python `round(value, 2)` on arbitrary binary ties: the port rounds
  `value * 100` half to even. The only caller rounds an Odoo `float_round`
  result, which is already a 2-decimal double, where the port is exact; other
  inputs are not reproduced.
- Multi-company recordsets: Odoo builds the day/hour encoding per company from
  the recordset; the port takes `encodeInDays` per line from the caller.
- Translations: the calendar display name is not translated in the port.
- `_is_readonly()` overrides in other addons (`project_timesheet_holidays`),
  and the access rules that decide which lines reach the compute.
- The UoM factors and the Product Unit precision: the caller resolves the hour
  and day units and the digits (`addon-uom`).
- The account move link and the analytic distribution behind the base partner
  compute.
- Mail/chatter: `message_partner_ids` is a plain id list here.
- ORM compute/store/depends wiring, recompute triggers and DML.
- The SQL grouping and read groups used elsewhere in the file.

## Intentional differences

- Odoo's `False` is `null` (many2one ids, numbers) or the empty string
  (calendar display name); ids are plain numbers.
- `_is_readonly()` is an input instead of a method; `_default_user()` takes
  the two ids instead of the context and environment.
- The UoM conversion takes `addon-uom` units and an explicit precision instead
  of the environment.
- Python `round` is reimplemented as half to even; see the unknown above.

Evidence: `odoo-old/addons/hr_timesheet/models/account_analytic_line.py`,
`odoo-old/addons/analytic/models/analytic_line.py`,
`odoo-old/addons/uom/models/uom_uom.py`,
`odoo-old/addons/hr_timesheet/tests/test_timesheet.py` and the tests under
`packages/addon-hr-timesheet/tests/`.
