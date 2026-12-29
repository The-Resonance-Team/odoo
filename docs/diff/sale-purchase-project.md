# Sale purchase project bridge

Odoo 20 `sale_purchase_project` is an `auto_install` technical bridge between
`sale_purchase`, `project_purchase` and `sale_project`. Its pure behavior lives
in `packages/addon-sale-purchase-project`, exported from
`@odoo/addon-sale-purchase-project`. Functions take plain values: no ORM,
recordsets, database or translations. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/sale_purchase_project/` unless stated otherwise).

Status is per method, never general parity. **Ported, verified** means a unit
test in `packages/addon-sale-purchase-project/tests/` asserts the ported
decision; it is not a differential claim against a running Odoo. All strings are
the English source literals.

Tier: `addon-sale-purchase-project` is declared in tier 6 of
`.dependency-cruiser.cjs`, above `addon-sale-purchase` (tier 5) whose base
value builders this bridge extends. The port takes those base values as opaque
inputs, so the package imports no other addon.

## Method mapping

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `account.analytic.line._get_billable_types` | `models/account_analytic_line.py:7-8` | `appendPurchaseOrderBillableType`, `PURCHASE_ORDER_BILLABLE_TYPE`; companion `selectionBillableType` | **Ported, verified** for appending `(150, '20_purchase_order', 'Purchase Orders')` to the inherited selection and for its sorted position between sequence 140 and 180 (`sale_project/models/account_analytic_line.py:26-43`). Evidence: `tests/analytic-line.test.ts`, 5 tests. Translation of the label and the `super()`/recordset wiring are out of scope. |
| `account.analytic.line._compute_project_billable_type` | `models/account_analytic_line.py:10-12` | `computeProjectBillableType` | **Ported, verified** for the inherited `amount >= 0 and unit_amount >= 0` gate (`sale_project/models/account_analytic_line.py:46-70`) and the cost branch this bridge triggers via `@api.depends('move_line_id.purchase_line_id')`; non-negative lines keep the inherited revenue-type callback. Evidence: `tests/analytic-line.test.ts`, 5 tests, after `test_analytic_line_billable_type_purchase_order` (`tests/test_sale_purchase_project.py:48-67`, `billable_type == '20_purchase_order'`). The `@api.depends` recompute trigger is a Gap. |
| `account.analytic.line._set_billable_cost` | `models/account_analytic_line.py:14-17` | `matchesPurchaseOrderBillableLine`, `resolveBillableCost` | **Ported, verified** for the filter predicate `category == 'vendor_bill' and move_line_id.purchase_line_id`, the `'20_purchase_order'` assignment on those lines and keeping `super()`'s result on the rest (`self - aals_purchase`). Evidence: `tests/analytic-line.test.ts`, 6 tests, after `test_analytic_line_billable_type_purchase_order` (`tests/test_sale_purchase_project.py:66-67`, which also asserts `category_report == 'costs'`, expressed by companion `computeCategoryReport`). The recordset filtering and field assignment are a Gap. |
| `sale.order.line._purchase_service_prepare_line_values` | `models/sale_order_line.py:9-14` | `applyProjectAnalyticDistribution` | **Ported, verified** for falling back to the project's `_get_analytic_distribution()` only when the SO line's `analytic_distribution` is empty, with `{}`/`null` treated as Python-falsy and the SO line's own distribution taking precedence. Evidence: `tests/sale-order-line.test.ts`, 6 tests, after `test_pol_analytic_distribution` (`tests/test_sale_purchase_project.py:13-46`, assertions at `:45-46`). The `super()` line values and the `_get_analytic_distribution()` plan lookup are caller inputs (Gaps). |
| `sale.order.line._purchase_service_prepare_order_values` | `models/sale_order_line.py:16-20` | `applyProjectToPurchaseOrderValues` | **Ported, verified** for merging `project_id` from `self.order_id.project_id.id` into the `super()` order values, with an empty many2one represented as `false`. Evidence: `tests/sale-order-line.test.ts`, 3 tests. No Odoo test asserts `project_id` on the generated PO; the `super()` order values (fiscal position, partner currency, dates) are caller inputs (Gaps). |

## Gaps

- **Models and ORM**: `account.analytic.line` and `sale.order.line` extensions,
  field definitions (`billable_type`, `category_report`), `@api.depends`
  recomputation on `move_line_id.purchase_line_id`, recordset filtering/writes,
  and `super()` dispatch stay with the caller. No database, tables, controllers
  or views are ported.
- **Translations**: `self.env._('Purchase Orders')` (`models/account_analytic_line.py:8`)
  and all `i18n/*.po` files are out of scope; the exported label is English.
- **Inherited analytic lookup**: `self.order_id.project_id._get_analytic_distribution()`
  (`models/sale_order_line.py:11`, defined in `analytic/models/analytic_line.py:71-73`)
  depends on the analytic plan columns and relevant-plan search; the caller
  supplies the resulting distribution map.
- **Base purchase value builders**: `super()._purchase_service_prepare_line_values`
  and `super()._purchase_service_prepare_order_values` belong to `sale_purchase`
  (ported as separate pure helpers in `@odoo/addon-sale-purchase`, with seller
  selection, UoM arithmetic, taxes, fiscal position and currency remaining ORM
  or caller inputs). The bridge helpers take the base dicts as inputs.
- **Inherited base computations**: `sale_project`'s `_selection_billable_type`,
  revenue-type derivation, `_set_billable_cost` fallback and
  `_compute_category_report` are included only as pure companions so the
  bridge's effects and Odoo's test assertions can be expressed; the full
  `sale_project` and `project_purchase` addons are not ported here.
- **Manifest**: `auto_install: True` (`__manifest__.py:10`) is an installation
  rule with no pure port.
- **JavaScript**: the addon ships no JS assets.
- **Verification**: no runtime differential against Odoo was run; expected
  values come from the pinned source and Odoo's own tests cited above.