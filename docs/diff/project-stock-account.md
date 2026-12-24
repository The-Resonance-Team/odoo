# Project stock account

## Scope

Odoo 20 `project_stock_account` bridges stock pickings, projects and analytic
accounting: the analytic lines of a picking take the project's analytic
distribution, and the mandatory analytic plans of the picking project are
enforced before those lines are generated. Its four model files are 8, 14, 20
and 43 lines.

This slice adds `packages/addon-project-stock-account`, a deep module with one
root entry point, `index.ts`, and `lib/` private. It sits in tier 5 of
`.dependency-cruiser.cjs`: it imports `@odoo/addon-analytic` (tier 2) for the
`AnalyticDistribution` type and `@odoo/addon-project` (tier 4) for
`DomainLeaf`. Tests import the package through its root entry only.

Out of scope: the view (`views/stock_picking_type_views.xml`), i18n, the
manifest, field storage and inverses, recordset searches, the `super()`
chain, the analytic-line create/unlink and the `ValidationError` raise. Pure
functions take those results as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_stock_account/models/` unless stated
otherwise).

"Ported" means the pure body is in `addon-project-stock-account` and
unit-tested; it does not mean the ORM wiring is ported.

## Method mapping

### `account.analytic.line` (`account_analytic_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `category` `selection_add` | `6-8` | `ANALYTIC_LINE_CATEGORY_ADDITIONS`, `extendAnalyticLineCategorySelection` in `lib/analytic-line.ts` | **Ported**: the base selection gains `('picking_entry', 'Inventory Transfer')` after its own entries. Evidence: `tests/analytic-line.test.ts`, 4 tests. |

### `account.analytic.applicability` (`analytic_applicability.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `business_domain` `selection_add` and `ondelete` | `9-14` | `ANALYTIC_APPLICABILITY_BUSINESS_DOMAIN_ADDITIONS`, `extendAnalyticApplicabilityBusinessDomainSelection`, `getAnalyticApplicabilityOnDelete` in `lib/analytic-applicability.ts` | **Ported**: the base selection gains `('stock_picking', 'Stock Picking')`; its uninstall policy is `cascade`, because the ORM defaults `selection_add` values to `set null` and refuses that on a required field (`odoo/orm/fields_selection.py:133-145`). Every other value keeps the `set null` default. Evidence: `tests/analytic-applicability.test.ts`, 5 tests. |

### `stock.picking.type` (`stock_picking_type.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `analytic_costs` field | `9-15` | `ANALYTIC_COSTS_DEFAULT` in `lib/stock-picking-type.ts` | **Ported** as the default only: a boolean field with no default is false. The stored compute with its `readonly=False` inverse is out of scope. Evidence: `tests/stock-picking-type.test.ts`, 1 test. |
| `_compute_analytic_costs` | `17-20` | `computeAnalyticCosts` in `lib/stock-picking-type.ts` | **Ported**: the compute depends on `code` but assigns `False` on every picking type, so the pure result is a constant false. Evidence: `tests/stock-picking-type.test.ts`, 1 test. |

### `stock.move` (`stock_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_valid_moves_domain` | `27-28` | `getValidMovesDomain` in `lib/stock-move.ts` | **Ported**: the domain leaf `picking_id.project_id != False`. Evidence: `tests/stock-move.test.ts`, 2 tests. |
| `_create_analytic_move` filtering | `11-14` | `getAnalyticMoveDomain`, `shouldCreateAnalyticMove`, `selectMovesForAnalyticCreation` in `lib/stock-move.ts` | **Ported** for the decision: the move's picking type must ask for analytic costs, then `OR(picking_id = False, picking_id.project_id != False)` keeps moves without a picking or with a project picking. Gap: the `super()` that prepares and creates the analytic lines and links them to the move. Evidence: `tests/stock-move.test.ts`, 9 tests. |
| `_get_analytic_distribution` | `16-18` | `getAnalyticDistribution` in `lib/stock-move.ts` | **Ported**: a non-empty project distribution wins; an empty or missing one falls back to the move's own distribution, because Python treats `{}` as falsy. Gap: the project-side provider and the `super()` distribution (empty in `stock_account`) are caller-supplied. Evidence: `tests/stock-move.test.ts`, 4 tests, after `test_analytics.py` asserting the project plan columns on the generated line. |
| `_prepare_analytic_line_values` | `20-25` | `prepareAnalyticLineValues` in `lib/stock-move.ts` | **Ported**: when the move has a picking, the line is renamed after the picking and categorized `picking_entry`; otherwise the base values are returned unchanged. Gap: the base values from `super()` (amount, unit amount, product, company, ref, `other` category). Evidence: `tests/stock-move.test.ts`, 4 tests. |
| `_prepare_analytic_lines` mandatory check | `30-43` | `findMissingMandatoryPlanNames`, `checkPickingMandatoryPlans`, `pythonListRepr`, `formatMandatoryPlansError` in `lib/stock-move.ts` | **Ported** for the guard (`if res and self.picking_id`), the missing-plan list comprehension and the Python-style list rendering of the message; the template is the caller's translation. Gap: the amount and unit-amount computation, the line create/unlink and the `ValidationError` raise. Evidence: `tests/stock-move.test.ts`, 12 tests, after `test_mandatory_analytic_plan_picking`. |

## Odoo test coverage

`addons/project_stock_account/tests/test_analytics.py` has three tests:

- `test_analytic_lines_generation_delivery` and
  `test_analytic_lines_generation_receipt` validate pickings and assert the
  generated analytic lines: amounts (`-300`, `-1000` outgoing; `300`,
  `1000` incoming) and the project's two plan columns. The amounts are
  `stock_account` valuation behavior (`docs/diff/stock-account-valuation.md`);
  the plan columns are the project distribution this package resolves. The
  line name/category override is not asserted by the tests.
- `test_mandatory_analytic_plan_picking` creates a mandatory
  `stock_picking` applicability, clears the plan on the project and expects
  a `ValidationError` on validation. `checkPickingMandatoryPlans` with that
  project and plan returns `['Plan 1']`; the raise stays in the caller.

The Odoo tests are ORM-level; the port asserts only their pure decisions.

## Unknown

- No Odoo test covers the `analytic_costs` compute or either selection map.
  Their ported behavior is read directly from the source.
- At the pin, `project.project` inherits `analytic.plan.fields.mixin`, which
  does not define `_get_analytic_distribution`; the only definition is on
  `account.analytic.line`. The caller is therefore responsible for supplying
  the project distribution, and the port does not claim which provider Odoo
  ends up using.
- `project_mrp_account` overrides `_compute_analytic_costs` to set the flag
  true for manufacturing picking types (`project_mrp_account/models/
  stock_picking_type.py:10-14`). Only the base constant is ported here.

## Intentional differences

- Odoo's `Domain` object becomes `DomainLeaf` leaves, and `Domain.OR`
  becomes `{ op: 'or', operands }`; ORM evaluation stays in the caller.
- Ids are `bigint`; an empty many2one is `null` and stays falsy for the
  mandatory-plan check (a `0n` id is falsy too, like Python `0`).
- The analytic distribution is the `AnalyticDistribution` JSON object of
  `@odoo/addon-analytic` (`Readonly<Record<string, number>>`).
- The error message is formatted from an untranslated template; the caller
  passes its translation, and the `ValidationError` itself is not ported.

Evidence: `odoo-old/addons/project_stock_account/` and the tests under
`packages/addon-project-stock-account/tests/`.
