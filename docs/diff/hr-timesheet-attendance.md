# HR timesheet attendance

Status of the `hr_timesheet_attendance` slice: the menu blacklist extension
and the report read group order. Reference: Odoo 20.0 at `67611077d3ee`.

The behavior lives in `packages/addon-hr-timesheet-attendance` (entry point
`index.ts`, implementation private under `lib/`). The addon tier is declared in
`.dependency-cruiser.cjs` (tier 4, a peer of `addon-hr-timesheet`; the package
imports no addon today - its pure function takes plain values).

## ir.ui.menu (`ir_ui_menu.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_load_menus_blacklist` | `9-13` | `loadMenusBlacklist` | **Ported**: a user without `hr_timesheet.group_hr_timesheet_user` loses the attendance report menu. No Odoo test covers the menu; cases derive from the source. |

## hr.timesheet.attendance.report (`report/hr_timesheet_attendance_report.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `formatted_read_group` | `73-77` | `formatReadGroupOrder` | **Ported**: without an order the groupby specs are the order, a `date:` spec descending. The base read group is the caller's. No Odoo test; derived from the source. |

## Out of scope

- The report's SQL view: `hr.timesheet.attendance.report` is a SQL view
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
- The package intentionally declares no dependency on
  `@odoo/addon-hr-timesheet` or `@odoo/addon-hr-attendance`: its pure
  functions take plain values, so those addons would be unused imports.

Evidence: `odoo-old/addons/hr_timesheet_attendance/`.