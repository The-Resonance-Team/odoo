# Sale purchase stock behavior

Pure `sale_purchase_stock` behavior lives in `packages/addon-sale-purchase-stock/lib/`
and is exported from `@odoo/addon-sale-purchase-stock`. The functions take
plain values: no ORM, recordset, database or translation. Odoo references are to
the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/sale_purchase_stock/` unless stated otherwise).

"Ported, verified" means the listed unit test mirrors an assertion of the Odoo
test module; it is not a differential claim against a running Odoo. "Ported"
means the pure body is reimplemented and unit-tested against the cited source.

## Scope

The bridge between `sale.order`/`sale.order.line`, `purchase.order`/`purchase.order.line`
and `stock.move`: the stock-reference purchase and sale order unions behind the
order counts, the sale line and routes added to prepared purchase stock moves,
the sale-line candidate filter, the procurement line values, the vendor-language
variant description, the dropshipping move description language and the vendor
notification plan. The inherited record values and searches are the caller's:
`@odoo/addon-sale-purchase` ports the `sale_purchase` order counts and
`@odoo/addon-purchase-stock` ports the `purchase_stock` move preparation and
candidate selection.

Views, data, controllers, wizards, i18n, mail rendering and ORM/DML
(create/write/unlink/search/read) are out of scope. Stored fields are storage,
not behavior. The package sits in addon tier 6 of `.dependency-cruiser.cjs`
because it builds on `@odoo/addon-purchase-stock`.

## sale_order.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Purchase order count | `_compute_purchase_order_count` (`:10-12`) | `computePurchaseOrderCount` in `lib/sale-order.ts` | **Ported**: the compute only calls super, so the count is the length of the merged purchase orders. Evidence: `tests/sale-order.test.ts`, 2 tests, after `test_link_sale_purchase_mto_link_multi_step` (`tests/test_sale_purchase_stock_flow.py:172-193`, `purchase_order_count == 1`). |
| Purchase orders | `_get_purchase_orders` (`:14-15`) | `mergePurchaseOrders` in `lib/sale-order.ts` | **Ported**: the recordset union of the line purchase orders and `stock_reference_ids.purchase_ids`, keeping the first occurrence order. Evidence: `tests/sale-order.test.ts`, 3 tests, after `test_mto_cancel_reset_to_quotation_and_update` (`:254-308`, `po == so.stock_reference_ids.purchase_ids`). |

## purchase_order.py

### purchase.order

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Sale order count | `_compute_sale_order_count` (`:10-12`) | `computeSaleOrderCount` in `lib/purchase-order.ts` | **Ported**: the compute only calls super, so the count is the length of the merged sale orders. Evidence: `tests/purchase-order.test.ts`, 2 tests. |
| Sale orders | `_get_sale_orders` (`:14-15`) | `mergeSaleOrders` in `lib/purchase-order.ts` | **Ported**: the recordset union of the line sale orders and `reference_ids.sale_ids`, keeping the first occurrence order. Evidence: `tests/purchase-order.test.ts`, 3 tests. |

### purchase.order.line

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Prepared stock moves | `_prepare_stock_moves` (`:21-30`) | `applySaleLineToStockMoveValues` in `lib/purchase-order-line.ts` | **Ported**: after the inherited preparation, a move forecasting a customer or transit destination is linked to the sale line, and every move of a sale line with routes links those routes. The location browse and the move create are the caller's. Evidence: `tests/purchase-order-line.test.ts`, 7 tests. |
| Sale line product | `_get_sale_order_line_product` (`:32-33`) | none | **Out of scope**: an accessor returning `sale_line_id.product_id`, no decision. |
| Candidate filter | `_find_candidate` (`:35-43`) | `filterCandidateLinesBySaleLine` in `lib/procurement.ts` | **Ported** for the sale-line filter: a dropshipping procurement (no destination moves, a sale line) only considers purchase lines of that sale line; the inherited selection is `selectCandidateLine` in `@odoo/addon-purchase-stock`, and the vendor-language conversion precedes it. Evidence: `tests/procurement.test.ts`, 4 tests, after `test_reordering_rule_not_merged_into_so_po` (`:603-632`). |
| Procurement line values | `_prepare_purchase_order_line_from_procurement` (`:45-54`) | `applyProcurementValuesToPurchaseLine` in `lib/procurement.ts` | **Ported, verified**: a procurement without destination moves copies its sale line (set or empty), and a non-empty analytic distribution is copied. The inherited values are the caller's. Evidence: `tests/procurement.test.ts`, 5 tests, after `test_mto_sale_order_propagates_analytic_distribution_to_purchase_line` (`:557-577`). |
| Vendor-language values | `_vendor_lang_procurement_values` (`:56-71`) | `vendorLangProcurementValues` in `lib/procurement.ts` | **Ported**: re-renders the variant description in the vendor language through a callback and strips it, only with an existing sale line, a variant description and a vendor language; the same values are returned otherwise. The translation context is the caller's. Evidence: `tests/procurement.test.ts`, 5 tests. |

## stock_move.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Move description | `_get_description` (`:9-15`) | `planMoveDescription` in `lib/stock-move.ts` | **Ported** for the decision: a dropshipping move (purchase line and destination address) describes the product in the destination language or the user language; otherwise the super description is kept, drawn in the picking partner, move partner or user language (`stock/models/stock_move.py` `_get_lang`, `:2570-2572`). The product description hook and picking type stay with the caller. Evidence: `tests/stock-move.test.ts`, 5 tests. |

## stock_rule.py

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Notify responsible | `_notify_responsible` (`:9-14`) | `planVendorNotification` in `lib/stock-rule.ts` | **Ported** for the plan: the origin sale orders of the procurement references, and the notified partners as the union of the product responsible partner and the origin orders' user partners. Posting the message (`_post_vendor_notification`, `purchase_stock/models/stock_rule.py:172-181`) is out of scope. Evidence: `tests/stock-rule.test.ts`, 4 tests. |

## Views

| Behavior | Odoo 20 | Rewrite | Status and evidence |
| --- | --- | --- | --- |
| Destination address readonly | `views/purchase_order_views.xml:9-12` | `computeDestAddressReadonly` in `lib/views.ts` | **Ported** for the expression `locked or has_sale_order`; the `groups="sales_team.group_sale_salesman"` attribute is an access-group decision and stays with the caller. `has_sale_order` is computed by `sale_purchase` (`@odoo/addon-sale-purchase`). Evidence: `tests/views.test.ts`, 3 tests. |
| Return action visibility | `views/stock_picking_views.xml:8-10` | `computeReturnActionVisible` in `lib/views.ts` | **Ported** for the negated expression `not show_return or not (state == 'done' or purchase_id or sale_id)`. Evidence: `tests/views.test.ts`, 4 tests. |

## Gaps

- The storage-backed models, fields and computes (`stock_reference_ids`,
  `reference_ids`, `sale_line_id`, `route_ids`, `dest_address_id`,
  `has_sale_order`) are schema and ORM; only the pure unions and decisions are
  ported. See [Modern schema](modern-schema-rewrite.md) and
  [Foundation storage](foundation-storage.md).
- Mail activities and message posting are not ported: `_post_vendor_notification`
  renders a translated markup body and posts on records. `planVendorNotification`
  returns only the records and partner ids.
- Translated labels and the variant description translation are the caller's:
  `vendorLangProcurementValues` takes the render callback.
- Views, XML data, access groups and i18n files are not ported.
- `_get_sale_order_line_product` is an accessor with no decision.
- The Odoo test module is mostly integration over recordsets (deliveries,
  reservations, valuation, access rights). Only the pure expectations are
  mirrored: the analytic distribution copy (`test_mto_sale_order_propagates_analytic_distribution_to_purchase_line`)
  and the order union/count context of the MTO tests.
