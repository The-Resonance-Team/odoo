# Project MRP account bridge

## Scope

Odoo 20 `project_mrp_account` links manufacturing orders and their analytic
costs to projects: it propagates a project's analytic account/distribution to MO
raw/finished moves and workorder analytic lines, validates mandatory analytic
plans, and marks manufacturing operation picking types as analytic-cost
pickings. The addon has 5 model files (101 lines total).

This slice adds `packages/addon-project-mrp-account`, a deep module with one
root entry point, `index.ts`, and `lib/` private. It sits in tier 5 of
`.dependency-cruiser.cjs` (above `addon-project`, tier 4) and declares
`@odoo/addon-project` as its only dependency. Tests import the package through
its root entry only.

Out of scope: the ORM/DML (`write`, `action_confirm` orchestration,
`_create_analytic_move`, `_create_or_update_analytic_entry`,
`_perform_analytic_distribution`, `sudo`, `ensure_one`), window action
opening, `fields.Date.context_today` timezone conversion, UoM conversion,
`_get_analytic_accounts` / `_get_analytic_distribution` /
`_get_mandatory_plans` / `get_relevant_plans` lookups, translation,
views/data/i18n/manifest and the ValidationError raise. Pure functions take
those results as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_mrp_account/models/` unless stated
otherwise).

"Ported, verified" means the pure body is in `addon-project-mrp-account` and
unit-tested; it does not mean the ORM wiring is ported.

## Method mapping

### `mrp.production` (`mrp_production.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `has_analytic_account` / `_compute_has_analytic_account` | `:9-17` | `computeHasAnalyticAccount` | **Ported, verified**: a production has an analytic account when its project resolves to at least one analytic account (`bool(p._get_analytic_accounts())`). Evidence: `tests/mrp-production.test.ts`, 2 tests. |
| `action_view_analytic_accounts` | `:19-27` | `buildAnalyticAccountsAction` | **Ported, verified** for the action values: act_window, `account.analytic.account`, domain on the project's analytic account ids, name, `list,form`. `ensure_one()` and opening the action stay in the caller. Evidence: `tests/mrp-production.test.ts`, 2 tests. |
| `write` | `:29-36` | `shouldRecomputeAnalyticOnProjectWrite` | **Ported, verified** for the guard: a project change on a non-draft production triggers analytic move and workorder analytic entry recomputation. The ORM write and the recomputation calls are out of scope. Evidence: `tests/mrp-production.test.ts`, 2 tests. |
| `_validate_analytic_distribution` | `:39-56` | `findMissingMandatoryPlanNames` | **Ported, verified** for the decision: mandatory relevant plans whose project column is empty are reported, in order. The `get_relevant_plans` lookup, `with_company`/`sudo` and the `ValidationError` raise are the caller's. Evidence: `tests/mrp-production.test.ts`, 3 tests. |
| `action_confirm` | `:58-60` | none | **Out of scope**: orchestration (validate then `super().action_confirm()`); the validation decision is ported above. |

### `mrp.workorder` (`mrp_workorder.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_create_or_update_analytic_entry_for_record` | `:10-16` | `selectWorkorderAnalyticDistribution`, `shouldCreateMoAnalyticLines` | **Ported, verified** for the pure decisions: use the project distribution only when the project exists and the picking type has analytic costs enabled, otherwise an empty distribution; create MO analytic lines only when distribution produced values. Gaps: `super()`, `_get_analytic_distribution`, `_perform_analytic_distribution` and the line create are out of scope. Evidence: `tests/mrp-workorder.test.ts`, 4 tests. |

### `stock.move` (`stock_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_analytic_distribution` | `:10-12` | `selectMoveAnalyticDistribution` | **Ported, verified**: the raw material production's project distribution wins; otherwise fall back to super. Evidence: `tests/stock-move.test.ts`, 3 tests. |
| `_prepare_analytic_line_values` | `:14-30` | `computeAnalyticLineValuesPatch` | **Ported, verified** for the value patch: raw material production sets `category='manufacturing_order'` and carries the finish date only when move and production are done and the finish date exists; a finished production sets the extra-cost name/ref/uom and manufacturing-order category. Gaps: `super()`, `_()` translation formatting and `context_today` are the caller's. Evidence: `tests/stock-move.test.ts`, 5 tests. |
| `_prepare_analytic_lines` | `:32-55` | `isFinishedMainProductMove`, `computeFinishedExtraCostUnitAmount`, `computeFinishedExtraCostAmount`, `selectFinishedExtraCostDistribution`, `findMissingMandatoryProjectPlanNames`, `shouldValidateMandatoryPlans` | **Ported, verified** for the pure decisions: the extra-cost branch applies only to the main finished product; unit amount is the producing quantity (converted by the caller) only when the move is done, else 0; amount is the negative extra cost times unit amount; distribution is sent only when amount is non-zero; mandatory project plans missing a value are reported and validation runs only when analytic line values exist for a production. Gaps: UoM conversion, `_perform_analytic_distribution`, `super()`, `_get_mandatory_plans` and the `ValidationError` raise are out of scope. Evidence: `tests/stock-move.test.ts`, 6 tests. |

### `stock.picking.type` (`stock_picking_type.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_analytic_costs` | `:12-17` | `computeAnalyticCosts` | **Ported, verified**: `mrp_operation` forces analytic costs on; other codes keep the super value. Evidence: `tests/stock-picking-type.test.ts`, 2 tests. |

### `stock.rule` (`stock_rule.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_mo_vals` | `:11-15` | `prepareMoValsProjectPatch` | **Ported, verified**: propagate the project id from procurement values when present (truthy), otherwise no patch. The `super()` call and MO creation are the caller's. Evidence: `tests/stock-rule.test.ts`, 2 tests. |

## Gaps

- **ORM/DML and action opening**: `write`, `action_confirm`, `action_view_analytic_accounts` opening, `_create_analytic_move`, workorder analytic entry creation, and `sudo()` are not ported.
- **Analytic distribution/plan resolution**: `_get_analytic_accounts`,
  `_get_analytic_distribution`, `_get_mandatory_plans`,
  `get_relevant_plans` and `_perform_analytic_distribution` are caller inputs;
  the package does not compute distributions or query plans.
- **UoM and date resolution**: `uom_id._compute_quantity` (producing qty to
  BoM UoM) and `fields.Date.context_today` timezone conversion are
  caller-supplied values.
- **Translation and errors**: the `_('Analytic Accounts')` label, the
  `"[EXTRA COST] %s"` formatting and the `ValidationError` messages are
  caller-owned.
- **Odoo test parity**: `project_mrp_account/tests/test_analytic_account.py`
  and `test_project_stock.py` are ORM integration tests (full MO/workorder
  flows). Their pure decisions are covered by source-grounded unit tests; no
  Odoo test is executed against this package.

## Unknown

- No Odoo test asserts the action dict, the picking-type analytic-cost flag, or
  the MO vals patch in isolation; the port follows the pinned source lines.
- The `project_mrp_account` addon depends on `project_mrp` and
  `project_stock_account`; this package imports only `@odoo/addon-project`
  because no other pure type is needed. The missing bridge packages are outside
  this slice.

Evidence: `odoo-old/addons/project_mrp_account/` and the tests under
`packages/addon-project-mrp-account/tests/`.
