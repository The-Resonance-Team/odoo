# Purchase repair

Pure `purchase_repair` behavior lives in
`packages/addon-purchase-repair/lib/` and is exported from
`@odoo/addon-purchase-repair`. The functions take plain values: no ORM,
recordset, database or translation. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/purchase_repair/models/` unless stated otherwise); the line ranges
below were read from that checkout.

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Scope

In scope: the source-repair link on `purchase.order` and the generated-purchase
link on `repair.order` — the id union/count and the window-action shape.

Out of scope everywhere: views (`views/purchase_views.xml`,
`views/repair_views.xml`), i18n, the manifest (`auto_install: True`), the
stored/computed field declarations, the ORM recordset traversal that reaches the
linked records, opening the actions, and every ORM/DML operation. The caller
supplies the already-traversed repair/purchase ids.

## purchase_order.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Repair count | `_compute_repair_count` (:13-16) | `computeRepairCount` in `lib/purchase-order.ts` | **Ported**: the number of distinct source repair orders behind the purchase order. Evidence: `tests/purchase-order.test.ts`, 2 tests. |
| Source repair ids | `_get_repair_orders` (:18-20) | `collectRepairOrderIds` in `lib/purchase-order.ts` | **Ported** for the union decision: order-line destination-move repair ids are unioned with reference-move repair ids, deduped in first-seen order (recordset union), dropping empty links. Gap: the ORM traversal (`order_line.move_dest_ids`, `reference_ids.move_ids`) is the caller's. Evidence: `tests/purchase-order.test.ts`, 4 tests. |
| Repair orders action | `action_view_repair_orders` (:22-36) | `buildRepairOrdersAction` in `lib/purchase-order.ts` | **Ported**: one repair opens its form (`res_id`); several open a list filtered on the ids and named `"Repair Source of %s"` (English, no translation); no repair returns the base form action. Evidence: `tests/purchase-order.test.ts`, 4 tests. |

## repair_order.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Purchase count | `_compute_purchase_count` (:12-15) | `computePurchaseCount` in `lib/repair-order.ts` | **Ported**: the number of distinct generated purchase orders behind the repair order. Evidence: `tests/repair-order.test.ts`, 2 tests. |
| Source purchase ids | `_get_purchase_orders` (:17-19) | `collectPurchaseOrderIds` in `lib/repair-order.ts` | **Ported** for the union decision: move-created purchase-line order ids are unioned with reference purchase ids, deduped in first-seen order, dropping empty links. Gap: the ORM traversal (`move_ids.created_purchase_line_ids.order_id`, `reference_ids.purchase_ids`) is the caller's. Evidence: `tests/repair-order.test.ts`, 4 tests. |
| Purchase orders action | `action_view_purchase_orders` (:21-35) | `buildPurchaseOrdersAction` in `lib/repair-order.ts` | **Ported**: one purchase opens its form (`res_id`); several open a list filtered on the ids and named `"Purchase Orders"`; no purchase returns the base form action. Evidence: `tests/repair-order.test.ts`, 4 tests. |

## Unknown

- `addon-repair` is not present in this repo, so `@odoo/addon-purchase-repair`
  cannot declare a workspace dependency on it and `.dependency-cruiser.cjs`
  cannot encode that tier edge. The Odoo addon depends on `repair` and
  `purchase_stock`; the package is placed in tier 6 (above
  `addon-purchase-stock`, tier 5) to respect the `purchase_stock` edge.
- The Odoo tests (`tests/test_repair_purchase_flow.py`,
  `test_repair_with_purchase_mto_link`,
  `test_repair_smart_buttons_with_purchase_mtso_link`,
  `test_repair_purchase_count_with_grouped_rfq`) are ORM/integration flows
  (MTO/MTSO procurement, grouped RFQ, confirm/validate). They are not ported as
  runtime tests; the pure count/action decisions those flows assert (single
  vs grouped purchase/repair counts and the single-record action `res_id`) are
  covered by the unit tests.
- No runtime differential against Odoo was run: expected values come from the
  pinned source.

## Intentional differences

- Odoo's empty recordset is `null` in inputs; record ids are `bigint`.
- The action dictionaries use the repo's camelCase action-plan shape
  (`resModel`, `viewMode`, `resId`) and omit the ORM-only `views` key; the
  view mode carries the same form/list decision.
- Translated labels are not ported: the names keep Odoo's English source
  strings (`"Repair Source of %s"`, `"Purchase Orders"`).
- The ORM graph traversal is an input to the pure functions, not reimplemented.
