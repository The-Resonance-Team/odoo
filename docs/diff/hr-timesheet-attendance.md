# HR timesheet attendance

Status of the `hr_timesheet_attendance` slice: the menu blacklist extension.
Reference: Odoo 20.0 at `67611077d3ee`.

The behavior lives in `packages/addon-hr-timesheet-attendance` (entry point
`index.ts`, implementation private under `lib/`). The addon tier is declared in
`.dependency-cruiser.cjs` (tier 4, a peer of `addon-hr-timesheet` and
`addon-hr-attendance`; the package imports neither today - its pure function
takes plain values).

## ir.ui.menu (`ir_ui_menu.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_load_menus_blacklist` | `13-17` | `loadMenusBlacklist` | **Ported**: a user without `hr_timesheet.group_hr_timesheet_user` loses the attendance report menu. No Odoo test covers the menu; cases derive from the source. |

## Out of scope

- The report itself: `hr.timesheet.attendance.report` is a SQL view
  (`report/hr_timesheet_attendance_report_view.xml`) over
  `account_analytic_line` and `hr.attendance`, with the total, cost and
  difference columns. Odoo test: `tests/test_timesheet_attendance.py:24-38`
  (`_read_group` sum of 6h timesheet vs 8h attendance) and `:40-60` (costs at
  the employee hourly cost). Porting SQL views is outside the pure-compute
  process.
- Views, security and data files.

## Unknown

- Runtime parity with Odoo: no differential run.
- ORM menu loading, `env.ref` resolution and the user group check: inputs.

## Intentional differences

- Odoo's `False` menu id is `null`; ids are `bigint`.
- The base blacklist and the group decision are inputs.

Evidence: `odoo-old/addons/hr_timesheet_attendance/`.