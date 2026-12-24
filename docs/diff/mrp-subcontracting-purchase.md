# MRP subcontracting purchase

Pure `mrp_subcontracting_purchase` behavior lives in
`packages/addon-mrp-subcontracting-purchase/lib/` and is exported from
`@odoo/addon-mrp-subcontracting-purchase`. The functions take plain values:
no recordset, ORM field, database or translation. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/mrp_subcontracting_purchase/` unless stated otherwise).

"Ported, verified" means the listed unit tests assert the behavior derived from
the cited source; it is not a differential claim against a running Odoo.

## Seams

- `@odoo/addon-purchase-stock`: `ValuationPart` is the shared
  `{ value, quantity, description? }` shape; `computeValueFromAccountMove`
  and `computeValueFromQuotation` port `stock.move`'s super valuation chain.
- `@odoo/addon-mrp-account`: `computeBomComponentsPrice` ports
  `product._get_bom_components_price`, whose result is an input to
  `calculateSubcontractedPoPrice` and `computeSubcontractedSellerResupplyCost`.
- `@odoo/addon-uom` / `@odoo/pkg-currency`: `computeQuantity`,
  `isZeroProductUnit`, `roundCurrency` and `isCurrencyZero`. UoM ids,
  factors, Product Unit digits and company currency rounding are caller-resolved.
- `@odoo/addon-stock-account`: `CostMethod` and `ValuationMode` types.
- `super()` results, `_bom_subcontract_find`, `fields.Date.context_today`,
  translated strings, window actions and ORM/DML stay with the caller.

## Method mapping

### `models/account_move_line.py`

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `_compute_cogs_move_ids` | `9-17` | `computeSubcontractCogsMoveIds` in `lib/account-move-line.ts` | **Ported, verified**: finished moves of matching product from the subcontracting productions of valued purchase moves are unioned with the current COGS move ids. Evidence: `tests/account-move-line.test.ts`, 3 tests. |

### `models/account_move.py`

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `_get_price_difference_lines_vals` | `7-35` | `applySubcontractPriceDifference` in `lib/account-move.ts` | **Ported, verified**: standard-cost lines with a purchase line shift `balance` by the signed component cost apportioned to the bill quantity over done production quantity, using the company currency rounding and zero guards. Evidence: `tests/account-move.test.ts`, 6 tests (Odoo cases: `test_mrp_subcontracting_purchase.py:538-580` credit 20 and `:582-640` credit 10). |
| `_post` | `37-46` | `selectDoneSubcontractProductionIds` in `lib/account-move.ts` | **Ported, verified** for the selection of done productions of posted purchase documents; the `_post_subcontract_extra_cost` call and `super()._post` are caller orchestration. Evidence: `tests/account-move.test.ts`, 2 tests. |

### `models/mrp_production.py`

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `subcontract_extra_move_id` | `8-11` | `SubcontractExtraCostPlanInput.hasExtraMove` | **Out of scope**: storage field; its truthiness is an input. |
| `_post_inventory` | `13-16` | none | **Out of scope**: calls super and the extra-cost hook for done productions. |
| `_post_subcontract_extra_cost` | `18-74` | `selectLastSubcontractDoneReceipt` in `lib/subcontract-receipts.ts`, `computeSubcontractExtraCostAmount` and `planSubcontractExtraCost` in `lib/mrp-production.ts` | **Ported, verified**: eligibility guards (no existing entry, non-standard cost, real-time valuation with accounts, non-zero rounded amount), latest receipt selection, quantity conversion and the balanced two-line entry plan. Gaps: the `account.move` create/post, `subcontract_extra_move_id` write, `context_today` and the translated description are caller-resolved. Evidence: `tests/mrp-production.test.ts`, 8 tests (Odoo case: `test_mrp_subcontracting_purchase.py:449-495`, 120 / -120). |

### `models/product_product.py`

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `_is_last_po_fallback_applicable` | `10-14` | `isLastPoFallbackApplicable` in `lib/product.ts` | **Ported, verified**: disables the fallback when `subcontractor_ids` is non-empty, otherwise defers to super's result. Evidence: `tests/product.test.ts`, 2 tests. |
| `_get_monthly_demand_moves_location_domain` | `16-26` | `buildMonthlyDemandMovesLocationDomain` in `lib/product.ts` | **Ported, verified**: `AND(OR(base, location_dest_id in subcontracting locations), location_id not in subcontracting locations)` as a plain domain tree. Evidence: `tests/product.test.ts`, 2 tests (Odoo case: `test_mrp_subcontracting_purchase.py:1403-1427`). |

### `models/purchase_order.py`

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `subcontracting_resupply_picking_count` | `10-12` | `computeSubcontractingResupplyPickingCount` in `lib/purchase-order.ts` | **Ported, verified**: the count of distinct resupply pickings; storage is out of scope. Evidence: `tests/purchase-order.test.ts`, 2 tests. |
| `_compute_subcontracting_resupply_picking_count` | `14-17` | `computeSubcontractingResupplyPickingCount` in `lib/purchase-order.ts` | **Ported, verified**: count of `_get_subcontracting_resupplies`. Evidence: `tests/purchase-order.test.ts`, 2 tests. |
| `action_view_subcontracting_resupply` | `19-20` | `selectSubcontractingResupplyIds` in `lib/purchase-order.ts` | **Gap**: the `_get_action_view_picking` window action is caller-side; the underlying picking selection is ported and verified in `tests/purchase-order.test.ts`, 2 tests. |
| `_get_subcontracting_resupplies` | `22-25` | `selectSubcontractingResupplyIds` in `lib/purchase-order.ts` | **Ported, verified**: distinct picking ids of productions behind `is_subcontract` order-line moves. Evidence: `tests/purchase-order.test.ts`, 2 tests (Odoo cases: `test_mrp_subcontracting_purchase.py:311-348,1347-1389`). |
| `_get_mrp_productions` | `27-30` | `filterProductionsWithActivePickingType` in `lib/purchase-order.ts` | **Ported, verified**: drops productions with inactive picking types unless `remove_archived_picking_types` is false; `active_test=False` is caller-resolved. Evidence: `tests/purchase-order.test.ts`, 2 tests. |

### `models/stock_move.py`

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `_is_purchase_return` | `10-12` | `isPurchaseReturnWithSubcontractReturn` in `lib/stock-move.ts` | **Ported, verified**: super's result OR `_is_subcontract_return`. Evidence: `tests/stock-move.test.ts`, 1 test. |
| `_get_value_from_account_move` | `14-42` | `computeSubcontractExtraCostValuation` in `lib/stock-move.ts` | **Ported, verified**: valuation difference between the bill plus quotation and the production extra cost, with the standard-cost standard price and full valued quantity, super fallback and caller-supplied description builder. Gaps: `super()._get_value_from_account_move`, `_get_value_from_quotation`, `valuation_without_extra` and translated formatting are caller-resolved. Evidence: `tests/stock-move.test.ts`, 5 tests. |

### `models/stock_picking.py`

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `subcontracting_source_purchase_count` | `10-12` | `computeSubcontractingSourcePurchaseCount` in `lib/stock-picking.ts` | **Ported, verified**: count of distinct source POs; storage is out of scope. Evidence: `tests/stock-picking.test.ts`, 2 tests. |
| `_compute_subcontracting_source_purchase_count` | `14-19` | `computeSubcontractingSourcePurchaseCount` in `lib/stock-picking.ts` | **Ported, verified**: count of `_get_subcontracting_source_purchase`. Evidence: `tests/stock-picking.test.ts`, 2 tests. |
| `action_view_subcontracting_source_purchase` | `21-38` | `buildSourcePurchaseAction` in `lib/stock-picking.ts` | **Ported, verified**: form view for one PO, filtered list for zero or several; the translated title is caller-supplied and opening the action stays with the caller. Evidence: `tests/stock-picking.test.ts`, 2 tests (Odoo cases: `test_mrp_subcontracting_purchase.py:149-263`). |
| `_get_subcontracting_source_purchase` | `40-45` | `selectSubcontractingSourcePurchaseIds` in `lib/stock-picking.ts` | **Ported, verified**: empty when `show_subcontracting_details_visible`, otherwise distinct POs of subcontracted reference moves behind resupply moves. Evidence: `tests/stock-picking.test.ts`, 2 tests (Odoo cases: `test_mrp_subcontracting_purchase.py:149-263`). |
| `_get_subcontract_mo_confirmation_ctx` | `47-50` | `withPurchaseOrderToNotify` in `lib/stock-picking.ts` | **Ported, verified**: adds `po_to_notify` to the confirmation context. Evidence: `tests/stock-picking.test.ts`, 1 test. |

### `models/stock_rule.py`

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `_get_lead_days` | `7-54` | `computeSubcontractLeadDays` in `lib/stock-rule.ts` | **Ported, verified**: vendor-vs-manufacturing+DTPMO branch (max), `total_delay` and `purchase_delay` increments, keyed description entries and merging of the buy rule's extra delays. Gaps: `_bom_subcontract_find`, seller selection, `super()` results and translated labels are caller-resolved. Evidence: `tests/stock-rule.test.ts`, 4 tests (Odoo case: `test_mrp_subcontracting_purchase.py:750-777`, 12 and 13 days). |
| `_notify_responsible` | `56-61` | `computeSubcontractNotifiedPartnerIds` in `lib/stock-rule.ts` | **Ported, verified** for the union of responsible and PO-user partners; `_post_vendor_notification` is caller-side. Evidence: `tests/stock-rule.test.ts`, 1 test. |

### `report/mrp_report_bom_structure.py`

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `_is_buy_route` | `11-12` | `isBuyRouteForSubcontract` in `lib/report-bom-structure.ts` | **Ported, verified**: super's decision false for a subcontract BoM. Evidence: `tests/report-bom-structure.test.ts`, 2 tests. |
| `_get_resupply_availability` | `15-23` | `computeSubcontractResupplyAvailability` in `lib/report-bom-structure.ts` | **Ported, verified**: delayed subcontract route returns `('estimated', delay + days_to_purchase)` and increments `lead_time` and `manufacture_delay`; caller applies the returned route values. Evidence: `tests/report-bom-structure.test.ts`, 2 tests. |

### `report/mrp_report_mo_overview.py`

| Odoo 20 method | Source lines | Rewrite entry point | Status with evidence |
| --- | --- | --- | --- |
| `_get_subcontracted_bom` | `9-14` | none | **Gap**: a sudo `mrp.bom._bom_subcontract_find` ORM lookup; `hasSubcontractedBom` is an input to the two cost helpers. |
| `_calculate_po_price` | `16-24` | `calculateSubcontractedPoPrice` in `lib/report-mo-overview.ts` | **Ported, verified**: adds `_get_bom_components_price(bom) * quantity` to super when a subcontract BoM exists. Evidence: `tests/report-mo-overview.test.ts`, 2 tests (Odoo case: `test_mrp_report_mo_overview.py:70-116`, 280 and 180). |
| `_get_seller_resupply_data` | `26-33` | `computeSubcontractedSellerResupplyCost` in `lib/report-mo-overview.ts` | **Ported, verified**: adds the component price times the quantity converted into the seller UoM. Evidence: `tests/report-mo-overview.test.ts`, 2 tests. |

## Gaps

- **Storage and ORM/DML**: model classes, fields (`subcontract_extra_move_id`,
  `subcontracting_resupply_picking_count`, `subcontracting_source_purchase_count`),
  `account.move` creation/posting, `_post_inventory` / `_post` orchestration,
  subcontract notification mail, window actions opened by `action_view_*`, and
  `active_test=False` / `ignore_vendor_lead_time` / `valuation_without_extra`
  contexts stay with the caller.
- **Super calls**: `super()` results from `stock_account`, `account`,
  `purchase_stock`, `mrp_subcontracting` and `mrp_subcontracting_account` are
  inputs; their own valuations and gaps are recorded in their ledgers
  (`stock-account-valuation.md`, `purchase-stock.md`, `mrp-account.md`).
- **Lookups**: `mrp.bom._bom_subcontract_find` (`_get_subcontracted_bom` and
  `_get_lead_days`), `product._select_seller`, `_get_bom_components_price`,
  `_get_value_from_account_move` / `_get_value_from_quotation` and
  `_get_subcontract_production` are caller-resolved from plain values.
- **Non-code assets**: `__manifest__.py`, views (`purchase_order_views.xml`,
  `stock_picking_views.xml`), demo data, QWeb/i18n and static assets are not ported.
- **Localization**: translated labels (`_("Source PO of %s")`,
  `"%s - Subcontracting"`, lead-time descriptions and valuation descriptions)
  are caller-supplied; descriptions are returned keyed or through a callback.
- **Domain representation**: Odoo's `Domain.AND`/`Domain.OR` is a plain
  `DomainExpression` tree of leaves, evaluated by the caller's ORM.
