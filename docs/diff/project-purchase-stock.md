# Project purchase stock bridge

## Scope

Odoo 20 `project_purchase_stock` (Project - Purchase - Stock) links purchase
orders and their generated stock pickings to projects. At the pinned checkout
(`67611077d3ee`) it has no JavaScript, views, security, data or wizard files:
just `__manifest__.py`, `__init__.py`, three `models/` files (18, 13 and 20
lines) and two `tests/` files. It is auto-installed when `project_purchase` and
`project_stock` are both installed.

This slice adds `packages/addon-project-purchase-stock`, a deep module with one
root entry point, `index.ts`, and `lib/` private. It sits in tier 5 of
`.dependency-cruiser.cjs` (above `addon-project`, tier 4) and imports
`DomainLeaf` from `@odoo/addon-project`; the other Odoo addon dependencies
(`project_purchase`, `project_stock`) are represented by the plain values the
functions take, with no workspace import. Tests import the root entry only.

Out of scope: the manifest, auto-install, ORM model registration, `super()`
dispatch, `with_context` on recordsets, `project_id` field storage, stock move
and purchase order creation, search and the subcontracting chain (BoMs,
manufacturing orders, resupply pickings, reordering rules).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_purchase_stock/` unless stated otherwise).
Line numbers are that checkout's.

"**Ported, verified**" means the pure decision is in `addon-project-purchase-stock`
and asserted by a unit test; it does not mean the ORM wiring is ported.

## Method mapping

### `purchase.order.line` (`models/purchase_order_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_create_stock_moves` | `9-17` | `resolveStockMoveProjectContext` | **Ported, verified** for the project-selection decision: `:16` reads `picking.project_id` when a picking is passed and `self.order_id.project_id` otherwise, and `:17` attaches `project_id` to the moves' context only when that project is set. A picking without a project does not fall back to the order project. Evidence: `tests/purchase-order-line.test.ts`, 6 tests. `super()._create_stock_moves(picking)` and `with_context` stay with the caller; the Odoo subcontracting test asserts the end-to-end resupply picking project (`tests/test_subcontracting_project.py:44-80`), whose pure decision is ported here. |

### `stock.move` (`models/stock_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_new_picking_values` | `9-12` | `resolveNewPickingProjectId`, `buildNewPickingValues` | **Ported, verified** for the `project_id` value decision: `:12` takes `env.context.get('project_id')` or `self.purchase_line_id.order_id.project_id.id`, always writing the `project_id` key (Odoo `False` when neither is set) over any super value. Evidence: `tests/stock-move.test.ts`, 10 tests. `super()._get_new_picking_values()` and picking creation stay with the caller; the receipt-picking assertion in Odoo's `test_project_is_propagated_to_subcontracting_resupply_picking` (`tests/test_subcontracting_project.py:65-67`) matches `:12` with the PO project and no context override. |

### `stock.rule` (`models/stock_rule.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_prepare_purchase_order` | `9-15` | `preparePurchaseOrderProjectValues` | **Ported, verified** for the PO create-value decision: `:11-12` takes `values[0].get('project_id')` when truthy, `:13-14` falls back to `env.context.get('project_id')`, and `:15` returns the super values unchanged when neither is set. Evidence: `tests/stock-rule.test.ts`, 6 tests; includes the auto-generated subcontracting PO expectation of Odoo's `test_project_is_propagated_to_auto_generated_subcontracting_purchase` (`tests/test_subcontracting_project.py:82-126`). `super()._prepare_purchase_order` and PO creation stay with the caller. |
| `_make_po_get_domain` | `17-20` | `addProjectToPurchaseOrderDomain` | **Ported, verified** for the merge-domain decision: `:19` appends `('project_id', '=', values.get('project_id', False))` to the super domain. Evidence: `tests/stock-rule.test.ts`, 6 tests; the caller-side domain checks reproduce Odoo's `test_po_creation_and_reuse_based_on_project` (`tests/test_reordering_rule.py:11-66`): a PO with a project is not reused by a projectless procurement, a projectless PO is reused only by a projectless procurement, and same-project POs match. `super()._make_po_get_domain`, the ORM search and domain evaluation stay with the caller. |

## Gaps

- **Storage-backed behavior (out of scope)**: model registration for
  `purchase.order.line`, `stock.move` and `stock.rule`, the `project_id`
  many2one fields on purchase orders and pickings, the `super()` chains in
  `addon-purchase`, `addon-purchase-stock` and `addon-stock`, and the recordset
  `with_context` call in `_create_stock_moves`.
- **Subcontracting chain (out of scope)**: the end-to-end receipt and resupply
  picking creation tested in `tests/test_subcontracting_project.py:44-80` and
  the reordering-rule procurement and PO creation tested in
  `tests/test_subcontracting_project.py:82-126` and
  `tests/test_reordering_rule.py:11-66`. Only the pure project-propagation and
  merge-domain decisions of the four methods above are ported; the ORM flows,
  BoM/MO/picking plumbing and database state are not.
- **Manifest and auto-install (out of scope)**: `__manifest__.py:3-11` declares
  `auto_install: True` with dependencies `project_purchase` and `project_stock`.
  Module installation and dependency resolution belong to the addon loader.
- **No JavaScript or QWeb**: none shipped at the pin (`i18n/*.po` only besides
  the Python files); translations are not ported.
- **Unknown / not differentially verified**: no live Odoo run was performed;
  expected values come from the pinned source and the two Odoo test files. The
  behavior of `values` with more than one entry in `_prepare_purchase_order`
  beyond `values[0]` is unported (the source reads only `values[0]`).
- **Intentional differences**: Odoo's `False` is `null` in inputs and `false`
  in emitted values/domain leaves; ids are `bigint`; functions return context
  deltas, value dicts and domain leaves instead of mutating recordsets or
  calling `super()`.