# Project expenses bridge

## Scope

Odoo 20 `project_hr_expense` is the bridge between Project and HR Expense: it
lets an expense created or computed in a project context take the project's
analytic distribution, opens the expense views from a project, and keeps
company-paid expense moves out of the project context. The pinned addon has two
Python model files, one Odoo test, two embedded-action view records and demo
data; it has no JavaScript.

This slice adds `packages/addon-project-hr-expense`, a deep module with one
root entry point, `index.ts`, and `lib/` private. It sits in tier 5 of
`.dependency-cruiser.cjs`, above `addon-hr-expense` and `addon-project`
(tier 4) and `addon-analytic` (tier 2). Tests import the package through its
root entry only.

Out of scope: the manifest, i18n, the embedded-action view records
(`views/project_project_views.xml`), the demo data
(`data/project_hr_expense_demo.xml`), the `_for_xml_id` action lookup, the
translated label, every ORM read and write, and the recordset loops.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_hr_expense/` unless stated otherwise).
"Ported" means the pure body is in `addon-project-hr-expense` and unit-tested;
it does not mean the ORM wiring is ported.

## Method mapping

### `hr.expense` (`models/hr_expense.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_analytic_distribution` | `7-14` | `computeProjectAnalyticDistribution` | **Ported, verified** for the branch decision: with a `project_id` context the expense keeps a non-empty distribution and otherwise takes the project's (`:12-14`); without one the hr_expense super compute runs through `addon-hr-expense`'s `computeAnalyticDistribution` (`:8-10`). The recordset loop and the field write are the caller's. Evidence: `tests/analytic-distribution.test.ts`, including `test_project_analytics_to_expense` (`tests/test_analytics.py:32-50`). |
| `create` | `16-24` | `applyProjectDistributionOnCreate` | **Ported, verified** for the vals transformation: with a `project_id` context and a non-empty project distribution, each vals without an `analytic_distribution` key gets it, and an existing key is kept even when false, like `vals.get(key, default)` (`:19-23`). `super().create` and the database write are out of scope. Evidence: `tests/analytic-distribution.test.ts`. |
| `_get_company_paid_move_creation_context` | `26-27` | `getProjectCompanyPaidMoveCreationContext` | **Ported, verified**: the hr_expense hook (`{}` in `hr_expense/models/hr_expense.py:1739-1744`, ported as `getCompanyPaidMoveCreationContext` in `addon-hr-expense`) plus `project_id: False`, with the base keys kept and `project_id` winning. Evidence: `tests/move-context.test.ts`. |

### `project.project` (`models/project_project.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_expense_action` | `11-24` | `buildExpenseAction` | **Ported, verified**: both arguments empty returns `{}` (`:12-13`); otherwise the base action is kept and `display_name`, the five default views, `context: {project_id}` and the given domain (or the id domain of the expenses) are set (`:14-20`); one expense outside an embedded action switches to the form view with its `res_id` (`:21-23`). The action lookup (`:14`) and the translated label (`:16`) are the caller's. Evidence: `tests/expense-action.test.ts`. |
| `action_open_project_expenses` | `26-28` | `buildProjectExpensesAction` (domain from `buildProjectExpenseDomain`) | **Ported, verified** for the pure values: `ensure_one` is the caller's single `projectId`, and the action is the expense action with domain `[('analytic_distribution', 'in', account_id.ids)]` (`:28`). Evidence: `tests/expense-action.test.ts`. |

## Gaps

- Storage-backed behavior: no model, table, controller or view is ported. The
  two `ir.embedded.actions` records that call `action_open_project_expenses`
  with `{"from_embedded_action": true}` stay with the caller's data.
- `project.project._get_analytic_distribution` is inherited from the analytic
  mixin (`analytic/models/analytic_line.py:71-73`, which joins the plan column
  account ids and returns `{key: 100}`). It is an input of this package,
  resolved by the caller; its own port belongs to the analytic package.
- `hr.expense._compute_analytic_distribution`'s super body and
  `_get_company_paid_move_creation_context`'s super body are ported in
  `addon-hr-expense`, not duplicated here.
- `create`'s ORM write, the `@api.model_create_multi` decorator and the
  recordset iteration of both computes are not ported.
- The demo data, the i18n files and the manifest are not ported.

## Unknown

- Odoo test coverage: `tests/test_analytics.py` covers only the analytic
  distribution of a created and recomputed expense, through the ORM. No Odoo
  test exercises `_get_expense_action`, `action_open_project_expenses` or
  `_get_company_paid_move_creation_context`; their evidence is the source and
  the unit tests above.
- The client-side effect of the returned action (views, context, `res_id`) is
  outside the pure port.

## Intentional differences

- Odoo mutates the create vals in place and the action dict in place; the port
  returns new objects and leaves its inputs untouched.
- Odoo evaluates `len(expense_ids)` when a domain is passed without expense ids
  outside an embedded action (`project_project.py:21`) and raises `TypeError` on
  `None`. The port treats a null expense ids as "not one expense" instead of
  crashing. Every real caller passes a domain only from an embedded action,
  whose context is true (`views/project_project_views.xml:8,18`).
- Odoo's domain triples become `DomainLeaf` objects
  (`{ field, operator, value }`) from `@odoo/addon-project`.
- Ids are `bigint`; the context key stays the string `project_id` with the
  value `false` (a falsy context value, not a missing key).

Evidence: `odoo-old/addons/project_hr_expense/`,
`odoo-old/addons/hr_expense/models/hr_expense.py`,
`odoo-old/addons/analytic/models/analytic_line.py` and the tests under
`packages/addon-project-hr-expense/tests/`.
