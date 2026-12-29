# Project sale expense bridge

## Scope

Odoo 20 `project_sale_expense` ("Project - Sale - Expense") adds full
traceability of reinvoiced expenses on the profitability report. At the pinned
checkout its `models/` directory holds three files (~90 lines); the manifest
depends on `sale_project`, `sale_expense` and `project_hr_expense` and sets
`auto_install: True`.

This slice adds `packages/addon-project-sale-expense`, a deep module with one
root entry point, `index.ts`, and `lib/` private. It sits in tier 5 of
`.dependency-cruiser.cjs` (above `addon-project`, `addon-sale` and
`addon-hr-expense`, tier 4), matching the Odoo dependency order; like
`addon-project-sms`, it declares no workspace dependency because every
exported function takes plain values, with the `super()`/base decisions passed
as arguments. Tests import the package through its root entry only.

Out of scope: views, i18n, the manifest, `auto_install`, field/schema
declarations, and every ORM/DML operation (searches, `read_group`, `browse`,
`with_prefetch`, `with_context`, creates, writes, recordset filtering and
super calls). The addon has no JavaScript, controllers or QWeb views at the
pin.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_sale_expense/` unless stated otherwise).

"Ported, verified" means the pure body is in `addon-project-sale-expense`
and an Odoo test asserts the behavior; "Ported" means the pure body is
unit-tested against the source but no Odoo test asserts it directly.

## Method mapping

### `account.analytic.line` (`models/account_analytic_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `category` `selection_add` | `8` | `EXPENSE_CATEGORY_SELECTION` | **Ported**: adds `('expense', 'Expense')` to the base selection. No Odoo test asserts the selection list; derived from the source. Evidence: `tests/analytic-line.test.ts`, 1 test. |
| `_get_billable_types` | `11-16` | `extendExpenseBillableTypes`, `selectExpenseBillableTypes`, `EXPENSE_BILLABLE_TYPES` | **Ported**: appends `(60, '18_expense_revenues', 'Expenses (Revenue)')` and `(170, '13_expense', 'Expenses (Costs)')` to the base list; `_selection_billable_type` (`sale_project/models/account_analytic_line.py:26-28`) sorts by sequence. Resulting billable types are asserted by Odoo cases `test_analytic_line_billable_type_expense_revenue`, `test_aal_category_expense`; the sequence ordering is derived from the source. Evidence: `tests/analytic-line.test.ts`, 3 tests. |
| `_compute_category_report` | `18-21` | `computeExpenseCategoryReport`, `REVENUE_BILLABLE_TYPES_WITH_EXPENSES` | **Ported, verified**: `18_expense_revenues` is `revenues`; all other types follow the base sale_project revenue list, else `costs`. Odoo cases: `tests/test_project_sale_expense.py::test_analytic_line_billable_type_expense_revenue` (`revenues`), `::test_analytic_line_billable_type_reinvoiced_expense` (`revenues`), `::test_aal_category_expense` (`costs`). Evidence: `tests/analytic-line.test.ts`, 9 tests. |
| `_set_billable_cost` | `23-27` | `setExpenseBillableCost` | **Ported, verified**: category `expense` takes `13_expense`; every other line keeps the base cost type (`12_vendor_bill` for `vendor_bill`, `30_other_costs` otherwise). Odoo cases: `test_company_paid_expense_from_project_no_phantom_revenue` (analytic lines mapped to `['13_expense']`), `test_aal_category_expense` (`13_expense`, `costs`). Evidence: `tests/analytic-line.test.ts`, 5 tests. |
| `_compute_project_billable_type` | `29-30` | none | **Out of scope**: only `super()._compute_project_billable_type()` with an `@api.depends('so_line.is_expense')` decoration; its pure decisions are `_get_invoice_type` and `_set_billable_cost` above, and the product-type/base invoice-type compute belongs to `sale_project`. |
| `_get_invoice_type` | `32-35` | `getExpenseInvoiceType` | **Ported, verified**: `category == 'expense'` or `so_line.is_expense` gives `18_expense_revenues`; other lines keep the base invoice type. Odoo cases: `test_analytic_line_billable_type_expense_revenue`, `test_analytic_line_billable_type_reinvoiced_expense`, `test_aal_category_expense`. Evidence: `tests/analytic-line.test.ts`, 4 tests. |

### `account.move.line` (`models/account_move_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_sale_determine_order` | `9-17` | `determineExpenseSaleOrderMapping` | **Ported**: project matches first, then expense matches override them. Unlike `sale_project::_sale_determine_order` and `sale_expense::_sale_determine_order`, this override does not call `super()`, so no invoice mapping from `sale` is included. The searches and `_read_group` in `_get_so_mapping_from_project` are out of scope; `buildExpenseOrderMapping` ports the pure part of its `_get_so_mapping_from_expense` callee (`sale_expense/models/account_move_line.py:22-26`). No Odoo test asserts the mapping directly; derived from the source. Evidence: `tests/move-line.test.ts`, 5 tests. |
| `_prepare_analytic_distribution_line` | `19-23` | `applyExpenseAnalyticLineCategory` | **Ported, verified**: when `expense_id` is set, the generated analytic line values get `category = 'expense'` on top of the `super()` values. Odoo case: `test_aal_category_expense` asserts `line.category == 'expense'`. Evidence: `tests/move-line.test.ts`, 3 tests. |

### `hr.expense` (`models/hr_expense.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_analytic_distribution` | `9-41` | `computeExpenseAnalyticDistribution` | **Ported, verified**: for expenses with `sale_order_id` when `'project_id'` is absent from the context, the expense and project distributions are merged when no project analytic account shares a root plan with an expense analytic account (project keys win on collision); otherwise the project distribution takes precedence. Distribution keys are parsed as comma-separated account ids following `analytic/models/analytic_mixin.py:50-58`; `with_prefetch`, `browse`, `super()` and the write are the caller's. Odoo case: `test_compute_analytic_distribution_expense` asserts the union, the project-less fallback and the shared-plan override. Evidence: `tests/hr-expense.test.ts`, 10 tests. |
| `_create_move` | `43-55` | `planExpenseMoveDistribution` | **Ported**: per-expense decision — unchanged when there is no `sale_order_id.project_id` or the expense already has a non-empty `analytic_distribution` (an empty dict is falsy in Odoo); otherwise set the project's distribution and flag `project._create_analytic_account()` when `project.account_id` is unset. The analytic account creation, the write and `super()._create_move()` are the caller's. No Odoo test asserts this plan directly; related Odoo cases `test_company_paid_expense_analytic_on_pnl_line_only` and `test_company_paid_expense_from_project_no_phantom_revenue` assert downstream move/analytic line results. Evidence: `tests/hr-expense.test.ts`, 6 tests. |

## Verified versus unknown

**Verified** by `packages/addon-project-sale-expense/tests/` (29 tests in 3
files): the selection entries and sequence order, the expense revenue and
expense cost billable types, the category report decision, the sale-order
mapping merge, the expense analytic line category, all three analytic
distribution branches (including multi-account keys and no root plan), and the
`_create_move` distribution plan. Expected values are transcribed from the
Odoo source and the cited Odoo tests. No differential run against a live
Odoo 20 instance is included.

**Unknown**: the interaction of the MRO with `sale_timesheet`'s
`_compute_category_report` (which sets `costs` for lines with a `project_id`
before calling `super()`) and `sale_project_stock` / `sale_purchase_project`
billable-type extensions is not verified at runtime; the port composes only
the `sale_project` base rule with this addon's override, and the caller
supplies base values.

## Gaps

- Storage-backed behavior is out of scope: the `account.analytic.line.category`
  `selection_add` field, `billable_type` / `category_report`
  `compute_sudo` stored fields, analytic distribution writes on
  `hr.expense` and `account.move.line`, and the posted move / analytic line
  generation.
- `_get_so_mapping_from_project` (`sale_project/models/account_move_line.py:37-78`):
  the analytic-account root-plan search, sale-order `_read_group` by project,
  `sorted('create_date', reverse=True)` and the preference for `state == 'sale'`
  are ORM-backed and not ported; the caller supplies `projectMapping`.
- Odoo tests asserting storage/ORM flows rather than a pure decision are not
  reproduced: `tests/test_expense_analytics.py::test_company_paid_expense_analytic_on_pnl_line_only`
  (distribution must stay on the P&L line only),
  `tests/test_project_sale_expense.py::test_company_paid_expense_from_project_no_phantom_revenue`
  (posted move's analytic lines), `::test_analytic_account_reinvoice_policy` and
  `::test_change_product_reinvoice_policy_analytic_distribution`.
- The `'project_id' not in context` guard of `_compute_analytic_distribution`
  is enforced upstream by `project_hr_expense`; the port assumes the guard
  already passed. `project_hr_expense::_get_company_paid_move_creation_context`
  clears `project_id` on the payment move (context/storage behavior, out of
  scope).
- Labels are the English `self.env._(...)` strings from the pinned source;
  i18n `.po` files and translations are out of scope.
