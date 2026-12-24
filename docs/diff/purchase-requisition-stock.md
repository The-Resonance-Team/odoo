# Purchase requisition stock

Pure `purchase_requisition_stock` behavior lives in
`packages/addon-purchase-requisition-stock/lib/` and is exported from
`@odoo/addon-purchase-requisition-stock`. The functions take plain values: no
ORM, recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/purchase_requisition_stock/models/` unless stated otherwise); the line
ranges below were read from that checkout.

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Scope

In scope: the pure decisions of `purchase_requisition.py`, `purchase.py` and
`stock.py` (default picking type selection, requisition move-dest linking,
requisition onchange, stock-rule PO preparation/domain and upstream requisition
document selection).

Out of scope: views, data, security, controllers, ORM/DML (search, warning
action, onchange wiring, super delegation), field storage and the
procurement/stock-move integration flow. The Odoo addon tests
(`tests/test_purchase_requisition_stock.py`) are ORM integration scenarios for
blanket-order replenishment; they are not ported as unit tests.

## purchase_requisition.py

| Odoo 20 method/field | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `purchase.requisition._default_picking_type_id` (incoming picking type for the company warehouse; warn when missing) | `models/purchase_requisition.py:9-13` | `selectDefaultPickingTypeId`, `needsWarehouseRedirectWarning` in `lib/purchase-requisition.ts` | **Ported, verified.** The candidate selection and the missing-warehouse warning decision are asserted. Evidence: `packages/addon-purchase-requisition-stock/tests/purchase-requisition-stock.test.ts` (`selectDefaultPickingTypeId`, `needsWarehouseRedirectWarning`). |
| `purchase.requisition.warehouse_id` / `picking_type_id` fields (default/domain/required) | `models/purchase_requisition.py:15-19` | - | **Out of scope.** Field declarations, domains and ORM default wiring. |
| `purchase.requisition.line.move_dest_id` field | `models/purchase_requisition.py:26` | - | **Out of scope.** Many2one storage field. |
| `purchase.requisition.line._prepare_purchase_order_line` (propagate downstream move) | `models/purchase_requisition.py:28-31` | `prepareRequisitionLineMoveDestIds` in `lib/purchase-requisition.ts` | **Ported, verified.** Links the downstream move id when present and returns an empty link set otherwise (caller builds the ORM command). Evidence: `packages/addon-purchase-requisition-stock/tests/purchase-requisition-stock.test.ts` (`prepareRequisitionLineMoveDestIds`). |

## purchase.py

| Odoo 20 method/field | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `purchase.order._onchange_requisition_id` (copy requisition operation type) | `models/purchase.py:10-14` | `applyRequisitionOnchange` in `lib/purchase-order.ts` | **Ported, verified.** Applies the requisition's operation type when a requisition is selected and leaves the current type unchanged when none is selected. Evidence: `packages/addon-purchase-requisition-stock/tests/purchase-requisition-stock.test.ts` (`applyRequisitionOnchange`). |

## stock.py

| Odoo 20 method/field | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `stock.rule._get_supplier_requisition` (requisition from supplierinfo) | `models/stock.py:30-33` | `getSupplierRequisitionId` in `lib/stock.ts` | **Ported, verified.** Returns the supplierinfo requisition id and null when supplierinfo is missing. Evidence: `packages/addon-purchase-requisition-stock/tests/purchase-requisition-stock.test.ts` (`getSupplierRequisitionId`). |
| `stock.rule._prepare_purchase_order` (copy requisition ref/id/currency) | `models/stock.py:10-19` | `preparePurchaseOrderRequisitionValues` in `lib/stock.ts` | **Ported, verified.** Copies partner_ref, requisition_id and currency when present; clears partner_ref/requisition_id and leaves currency unchanged when no requisition is linked. Evidence: `packages/addon-purchase-requisition-stock/tests/purchase-requisition-stock.test.ts` (`preparePurchaseOrderRequisitionValues`). |
| `stock.rule._make_po_get_domain` (group by requisition) | `models/stock.py:21-28` | `addRequisitionToPoDomain` in `lib/stock.ts` | **Ported, verified.** Appends the `requisition_id` domain tuple only when a requisition is present. Evidence: `packages/addon-purchase-requisition-stock/tests/purchase-requisition-stock.test.ts` (`addRequisitionToPoDomain`). |
| `stock.move.requisition_line_ids` field | `models/stock.py:40` | - | **Out of scope.** One2many storage field. |
| `stock.move._get_upstream_documents_and_responsibles` (active requisition upstream docs) | `models/stock.py:42-48` | `selectUpstreamRequisitionDocuments`, `EXCLUDED_REQUISITION_STATES` in `lib/stock.ts` | **Ported, verified.** Returns active requisition documents, returns an empty list when lines exist but all requisitions are done/cancelled, and returns null to delegate to super when no requisition lines exist. Evidence: `packages/addon-purchase-requisition-stock/tests/purchase-requisition-stock.test.ts` (`selectUpstreamRequisitionDocuments`). |

## Gaps

- `_default_picking_type_id` performs an ORM search and calls
  `_warehouse_redirect_warning()`; only the candidate-selection predicate and
  the warning decision are ported. The actual search/domain execution and the
  warning action are ORM/UI wiring.
- `_prepare_purchase_order_line` extends `super()`; only the
  `move_dest_ids` link decision added by this addon is ported. The base
  purchase-requisition line preparation remains out of scope.
- `_onchange_requisition_id` delegates to `super()`; only this addon's
  picking-type copy is ported.
- `_prepare_purchase_order` / `_make_po_get_domain` depend on the stock-rule
  procurement values and super results; the pure patch/domain delta is ported,
  not the procurement flow.
- `_get_upstream_documents_and_responsibles` uses `sudo()` and delegates to
  `super()` when no requisition lines exist; the pure filtering/mapping is
  ported and delegation is signalled by `null`.
- No Odoo 20 `purchase_requisition_stock` test asserts these helpers directly;
  the addon's tests are replenishment integration scenarios. Unit tests verify
  the source-derived decisions.
- Data/view/security records (`data/purchase_requisition_stock_data.xml`,
  `views/purchase_requisition_views.xml`, `security/ir.access.csv`) are out
  of scope.
