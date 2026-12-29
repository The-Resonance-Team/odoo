# Sale project stock bridges

## Scope

Odoo 20 `sale_project_stock` adds inventory-transfer traceability to the
project profitability report and reinvoices stock pickings onto the project's
sales order. Its Python code is four model files (29, 17, 77 and 62 lines)
plus two Odoo test files.

The pure behavior lives in `packages/addon-sale-project-stock`, a deep module
with one root entry point, `index.ts`, and private `lib/`. Tests import the
entry point only. The package declares `@odoo/addon-project-stock` (tier 5),
`@odoo/addon-uom` (tier 1) and `@odoo/pkg-currency`, and sits in tier 6 of
`.dependency-cruiser.cjs`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sale_project_stock/` unless stated otherwise).

"Ported" means the pure decision is in `addon-sale-project-stock` and unit-tested;
it does not mean the ORM wiring is ported. "Ported, verified" marks behavior
asserted by an Odoo test and matched by a unit test here. Status is per method.

## Method mapping

### `account.analytic.line` (`models/account_analytic_line.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `_get_billable_types` | `9-13` | `appendPickingBillableTypes`, `PICKING_BILLABLE_TYPES` | **Ported, verified** for the two appended entries `(80, '15_picking_entry_positive', ...)` and `(190, '16_picking_entry_negative', ...)` and translated label overrides. Evidence: `tests/analytic-line.test.ts`, 2 tests; indirectly exercised by Odoo `test_analytic_line_billable_type` (`tests/test_analytic_line.py:38-70`). |
| `_compute_category_report` | `15-19` | `computeCategoryReport` | **Ported, verified** for picking revenue `'revenues'`, picking cost `'costs'` (Odoo `test_analytic_line_billable_type`, :67-70), the `sale_project` base revenue list and a caller-narrowed base list. Evidence: `tests/analytic-line.test.ts`, 4 tests. |
| `_set_billable_cost` | `21-24` | `selectBillableCost` | **Ported, verified** for `picking_entry` → `'16_picking_entry_negative'` (Odoo `test_analytic_line_billable_type`, :67) and the `sale_project` super fallback `'12_vendor_bill'`/`'30_other_costs'`. Evidence: `tests/analytic-line.test.ts`, 2 tests. |
| `_get_invoice_type` | `26-29` | `selectInvoiceType` | **Ported, verified** for `picking_entry` → `'15_picking_entry_positive'` (Odoo `test_analytic_line_billable_type`, :69) and pass-through of super's type. Evidence: `tests/analytic-line.test.ts`, 2 tests. |

### `project.project` (`models/project_project.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `_get_picking_action` | `9-17` | `selectWarehousePickingTypeId`, `applyWarehouseToPickingAction` | **Ported**: outgoing uses `property_warehouse_id.out_type_id.id`, incoming uses `in_type_id.id`, other types / missing warehouse leave the `@odoo/addon-project-stock` super action unchanged, and an empty warehouse picking type yields `false`. Odoo ships no test for this method; evidence: `tests/project-project.test.ts`, 7 tests. |

### `stock.move` (`models/stock_move.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `_sale_get_invoice_price` | `10-37` | `selectSaleInvoicePrice` | **Ported, verified** for the `sales_price` pricelist branch (500.0) and the `cost` standard-price branch (100.0) asserted by Odoo `test_picking_reinvoicing` (`tests/test_reinvoice.py:47-86`). Zero quantity at Product Unit precision, currency rounding, conversion branch and fail-closed missing inputs are **Ported** by unit test only. Evidence: `tests/stock-move.test.ts`, 7 tests. |
| `_sale_prepare_sale_line_values` | `39-58` | `prepareSaleLineValues` | **Ported, verified** for the create-value keys, zero discount, `price_unit`, `product_uom_qty` and `qty_delivered` asserted by Odoo `test_picking_reinvoicing` (:69-85). Tax mapping is a caller input. Evidence: `tests/stock-move.test.ts`, 2 tests. |
| `_get_new_picking_values` | `60-64` | `applyProjectToNewPickingValues` | **Ported**: sets `project_id` only when super's values leave it unset. Odoo has no direct test; evidence: `tests/stock-move.test.ts`, 1 test. |
| `_assign_picking_values` | `66-70` | `applyProjectToAssignPickingValues` | **Ported**: sets `project_id` from `self[:1].sale_line_id.order_id.project_id.id`, emitting `false` when empty. Odoo has no direct test; evidence: `tests/stock-move.test.ts`, 1 test. |
| `_prepare_procurement_values` | `72-77` | `applyProjectToProcurementValues` | **Ported**: adds `project_id` only when a project is set. Odoo has no direct test; evidence: `tests/stock-move.test.ts`, 1 test. |

### `stock.picking` (`models/stock_picking.py`)

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `button_validate` super call and return | `10-13`, `61` | none | **Out of scope**: `super().button_validate()`, the `res is not True` short-circuit and the `sale.order.line.create` call. |
| `button_validate` reinvoicing guards | `15-22` | `shouldReinvoicePicking`, `selectReinvoicableMoves` | **Ported, verified** for the `{'sales_price', 'cost'}` move filter (Odoo `test_picking_reinvoicing` creates exactly 2 lines from 2 reinvoicable moves out of a picking). Empty project, missing reinvoiced order and `analytic_costs = False` guards are **Ported** by unit test only. Evidence: `tests/stock-picking.test.ts`, 2 tests. |
| `button_validate` sales-order state checks | `23-45` | `findReinvoiceOrderBlocker`, `reinvoiceOrderErrorMessage` | **Ported**: draft/sent, cancel then locked precedence, and Odoo's English `UserError` texts. Odoo tests do not cover these branches; evidence: `tests/stock-picking.test.ts`, 2 tests. |
| `button_validate` last sequence lookup | `49-53` | `resolveLastSaleLineSequence` | **Ported**: first returned sequence or default `100`; the `search_read` itself is caller-owned. Evidence: `tests/stock-picking.test.ts`, 1 test. |
| `button_validate` price and sale line batch | `55-61` | `prepareReinvoicingSaleLines` with `selectSaleInvoicePrice` and `prepareSaleLineValues` | **Ported, verified** for Odoo `test_picking_reinvoicing` (`tests/test_reinvoice.py:69-85`): two lines at `price_unit` 100.0 (qty 3) and 500.0 (qty 5), numbered from 100. Evidence: `tests/stock-picking.test.ts`, 3 tests. |

## Gaps

- **Storage and ORM out of scope**: models, fields and their compute/store/readonly
  wiring (`account.analytic.line.billable_type`, `category_report`,
  `category = 'picking_entry'`; `project.project.reinvoiced_sale_order_id`;
  `stock.picking.project_id`; `stock.picking.type.analytic_costs`;
  `product.template.reinvoice_policy`; `res.users.property_warehouse_id`),
  `super()` chains, `sudo`, `with_context(skip_procurement=True)`,
  `search_read`, `create`, `button_validate` itself, and the manifest's
  `auto_install` / `depends`.
- **Caller-owned external services**: `pricelist._get_product_price`,
  `fiscal_position.map_tax`, `decimal.precision.precision_get('Product Unit')`,
  `res.currency._convert` and `ir.ui.view._render_template` are passed in as
  plain values. `res.currency.round` uses `@odoo/pkg-currency.roundCurrency`.
- **Translations and exceptions**: `self.env._(...)` labels and `UserError`
  raising stay with the caller; the English source strings are returned.
- **Super-chain boundary**: `computeCategoryReport` models `sale_project`'s
  `REVENUE_BILLABLE_TYPES` plus this addon's override. The
  `sale_timesheet._compute_category_report` override (project timesheets report
  `'costs'`) stays with the caller via the `baseRevenueTypes` argument.
- **Odoo test assertions outside this addon**: `qty_invoiced == 0` and
  `qty_delivered_method == 'stock_move'` (`tests/test_reinvoice.py:73-85`)
  are `sale.order.line` ORM computes; the pure port outputs only the create
  values, so those two fields remain unknown here.
- **Unknown**: Odoo ships no test for `project.project._get_picking_action`'s
  warehouse override, the sales-order state errors, or the `stock.move`
  project propagation helpers; their behavior is matched to source and asserted
  by unit tests here, not verified against a running Odoo.
- **Intentional differences**: Odoo's snake_case create-value keys are kept;
  ids are `bigint`; an empty many2one `.id` is `false`, while `null` means
  an absent caller value and triggers a fail-closed error where a price or
  rounding is required.
