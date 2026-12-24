# Project MRP Stock Landed Costs

## Scope

Odoo 20 `project_mrp_stock_landed_costs` (Project MRP Landed Costs) is an
auto-installed technical bridge: its entire Python side is one 13-line file
extending `stock.valuation.adjustment.lines` so that landed costs applied to
manufacturing orders carry the manufacturing project's analytic distribution
onto the generated account move lines. There is no JavaScript, no tests
directory and no view, data or security file in the addon.

This slice adds `packages/addon-project-mrp-stock-landed-costs`, a deep
module with one root entry point, `index.ts`, and `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-project-mrp-stock-landed-costs` sits in
tier 6 alongside `addon-mrp-account`, above the tier-5 MRP/project addons and
above `addon-analytic` (tier 1), whose `AnalyticDistribution` type it
imports. The manifest dependencies (`project_mrp_account`,
`mrp_landed_costs`) determine the tier; the port takes the resolved values as
plain inputs, so no other addon is imported.

Out of scope: the manifest (`auto_install` bridge wiring), i18n, model
inheritance and `super()` dispatch, ORM field access and traversal, the
`stock.landed.cost` / `stock.valuation.adjustment.lines` schema and account
move line creation, and the `analytic_distribution` format/validation rules
owned by `addon-analytic`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_mrp_stock_landed_costs/` unless stated
otherwise). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-project-mrp-stock-landed-costs`
and unit-tested; it does not mean the ORM wiring is ported.

## Method mapping

### `stock.valuation.adjustment.lines` (`models/stock_landed_costs.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_inherit = 'stock.valuation.adjustment.lines'` | `7` | none | **Out of scope**: model inheritance and `super()` dispatch. |
| `_prepare_account_move_line_values` | `9-13` | `prepareValuationAdjustmentLineValues`, `shouldApplyManufacturingAnalyticDistribution`, `MANUFACTURING_TARGET_MODEL` | **Ported**: the base values from `super()` (`:10`) are copied; when `cost_id.target_model == 'manufacturing'` (`:11`), `analytic_distribution` is set to the project's distribution (`:12`); otherwise the base values are returned unchanged. Evidence: `packages/addon-project-mrp-stock-landed-costs/tests/valuation-adjustment-line.test.ts` (9 tests). No Odoo test covers this method (the addon has no `tests/` directory), so expectations are derived from the source branches. |

### Support items from the dependency addons

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `super()._prepare_account_move_line_values` | `addons/stock_landed_costs/models/stock_landed_cost.py:395-399` | `baseValues` input | **Out of scope**: returns `{name, product_id, quantity: 0}`; taken as a plain input. |
| `_get_analytic_distribution` | `addons/analytic/models/analytic_line.py:71-73`, `addons/project_mrp_account/models/stock_move.py:10-12` | `analyticDistribution` input | **Out of scope**: ORM/project resolution; the resulting JSON dict (`{}` with no analytic accounts) is supplied by the caller. |
| `manufacturing` on `target_model` | `addons/mrp_landed_costs/models/stock_landed_cost.py:12-14` | `MANUFACTURING_TARGET_MODEL` | **Ported** as the compared selection value; the `selection_add` and `ondelete` schema are out of scope. |
| `__init__.py`, `models/__init__.py` | `1-3`, `1-3` | none | **Out of scope**: Python module imports. |
| `__manifest__.py` | `3-11` | none | **Out of scope**: manifest metadata (`depends`, `auto_install`); represented by the tier order. |
| `i18n/` | `*` | none | **Out of scope**: translations. |

## Gaps

- The addon ships no Odoo tests at the pin, so no differential run against a
  live Odoo validates the ported decision.
- Model inheritance, `super()` call order and the ORM traversal
  (`self.cost_id.target_model`, `self.move_id.production_id.project_id`) are
  not ported; the caller resolves the manufacturing order and its project.
- Multi-record `self` semantics and empty many2one behavior (`False` on an
  unresolved `production_id` or `project_id`) stay with the caller's ORM
  layer.
- The `stock.landed.cost` / `stock.valuation.adjustment.lines` storage and
  the `_create_account_move_line` posting path
  (`stock_landed_costs/models/stock_landed_cost.py:401-420`) are out of scope.
- Validation of the resulting `analytic_distribution` (keys, percentages,
  mandatory plans) belongs to `addon-analytic` and `account.analytic.mixin`;
  this port neither parses nor normalizes it.
- `mrp_landed_costs` itself (its `selection_add`, `mrp_production_ids`,
  `_get_targeted_move_ids` and views) is not ported here.

## Intentional differences

- Odoo's `False` is `null`; ids supplied in `baseValues` are `bigint`.
- `prepareValuationAdjustmentLineValues` returns a new object rather than
  mutating the `super()` dict in place.
- `analytic_distribution` is assigned unconditionally on the manufacturing
  branch, preserving an empty `{}` or `null` exactly as Odoo assigns the
  result of `_get_analytic_distribution()`.
- The `AnalyticDistribution` type is imported from
  `@odoo/addon-analytic/distribution` (a root entry point).

## Evidence

- `odoo-old/addons/project_mrp_stock_landed_costs/__manifest__.py`,
  `models/stock_landed_costs.py`
- `odoo-old/addons/stock_landed_costs/models/stock_landed_cost.py:395-420`
- `odoo-old/addons/mrp_landed_costs/models/stock_landed_cost.py:10-14`
- `odoo-old/addons/analytic/models/analytic_line.py:71-73`
- `packages/addon-project-mrp-stock-landed-costs/tests/valuation-adjustment-line.test.ts`
