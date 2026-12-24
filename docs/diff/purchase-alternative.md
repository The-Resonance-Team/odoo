# Purchase alternative behavior

Pure `purchase_alternative` behavior lives in
`packages/addon-purchase-alternative/lib/` and is exported from
`@odoo/addon-purchase-alternative`. The functions take plain values: no ORM,
recordset, database, browser service or translation. Odoo references are to the
pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/purchase_alternative/` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Seams

- **`addon-uom`** (`packages/addon-uom`): `uom_id._compute_price(...)` is
  `computePrice`. Units and factors are caller-resolved `UnitOfMeasure`
  values.
- **ORM/master data**: purchase orders, order lines, groups, partners,
  supplier infos, currencies, payment terms and units are plain values here.
  The caller reads and writes them, resolves the xmlids to view ids, merges
  its context and runs the actions.

## models/purchase.py

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `purchase.order.group.write` | `14-18` | `selectGroupsToUnlink` | **Ported**: the group-implosion filter (`len(order_ids) <= 1`). The write and the unlink are the caller's. Evidence: `tests/groups.test.ts`, after `test_08_purchases_multi_linkages`. |
| `purchase_group_id`, `alternative_po_ids` fields | `24-29` | `computeAlternativePoDomain` | **Partial**: the structured domain (another PO, still `draft`/`sent`/`to approve`) is ported. **Out of scope**: the many2one/one2many schema, the related inverse, `check_company` and the help text. |
| `button_confirm` | `31-46` | `planAlternativeConfirm`, `selectOpenAlternativeOrderIds` | **Ported** for the warning decision: skip context, open alternatives excluding self, wizard action and its default context. **Out of scope**: the actual confirm. Evidence: `tests/order.test.ts`, after `test_07_alternative_purchases_wizards`. |
| `create` | `48-58` | `planOriginAlternativeCreate` | **Ported** for the group decision: join the origin group or create it with the origin and the new orders. **Out of scope**: the create. Evidence: `tests/groups.test.ts`, after `test_07`. |
| `write` | `60-82` | `planAlternativeLinkWrite`, `planPurchaseGroupMerge` | **Ported** for both explicit branches: creating a group when ungrouped orders are linked, unlinking a group left with one order, and merging the orders left in the old group into the target. **Out of scope**: the write and the one2many inverse mechanics. Evidence: `tests/groups.test.ts`, after `test_08`. |
| `action_create_alternative` | `84-94` | `buildCreateAlternativeAction` | **Ported** for the action dictionary and the `default_origin_po_id` context. **Out of scope**: resolving the view xmlid and merging the caller context. Evidence: `tests/order.test.ts`. |
| `action_compare_alternative_lines` | `96-111` | `buildCompareAlternativeLinesAction` | **Ported** for the action dictionary, the order-and-alternatives domain and the group-by/product context. **Out of scope**: resolving the view xmlid and merging the caller context. Evidence: `tests/order.test.ts`. |
| `get_tender_best_lines` | `113-163` | `getTenderBestLines` | **Ported**: per product the lowest company-currency subtotal, earliest planned date and lowest unit price (converted to the product unit with addon-uom `computePrice`), with ties kept and zero quantity/subtotal and cancelled/confirmed lines skipped. Gaps: `price_total_cc` and `date_planned` are caller inputs, and Odoo's `list(set)` order is unspecified (ids are sorted here for determinism). Evidence: `tests/order-line.test.ts`, after `test_07` and `test_12_alternative_po_line_different_currency`. |
| `_merge_po_post_process` | `165-169` | `computeMergedAlternativeIds` | **Ported** for the union decision. **Out of scope**: the RFQ merge. Evidence: `tests/order.test.ts`, after `test_alternative_purchase_order_merge`. |
| `price_total_cc`, `company_currency_id`, `_compute_price_total_cc` | `175-181` | `computePriceTotalCc` | **Ported** for the compute (`price_subtotal / currency_rate`, raising on a zero rate like Python). **Out of scope**: the related company-currency field and the stored compute wiring. Evidence: `tests/order-line.test.ts`, after `test_12`. |
| `action_clear_quantities` | `183-196` | `planClearQuantities` | **Ported** for the plan: zeroed line ids (not cancelled/confirmed) and the "Some not cleared" notification. **Out of scope**: the write and the client action. Evidence: `tests/order-line.test.ts`. |
| `action_choose` | `198-210` | `planChooseLines` | **Ported**: the related-line filter (quantity, same product, not the chosen lines), then the clear plan or the "Nothing to clear" notification. The chosen line keeps its price unit because only quantities are cleared. **Out of scope**: the client action. Evidence: `tests/order-line.test.ts`, after `test_09_alternative_po_line_price_unit`. |

## wizard/purchase_alternative_create.py

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and defaults | `9-22` | `COPY_PRODUCTS_DEFAULT` | **Partial**: the `copy_products` default `True` is exported. **Out of scope**: the transient model, `partner_ids` required, the warning-message group and the origin many2one. |
| `_compute_purchase_warn_msg` | `24-39` | `computePurchaseWarnMsg`, `formatPartnerWarning`, `formatProductWarning` | **Ported**: the warning-group gate, the partner warning with company fallback, and the product warnings. Faithful quirks: a partner warning replaces the earlier one and product warnings are appended inside the partner loop (repeated per partner, absent without partners). Gaps: translations are not ported (English only). Evidence: `tests/alternative-create.test.ts`. |
| `action_create_alternative` | `41-56` | `buildAlternativeCreateAction`, `computeAlternativeCreateContext` | **Ported** for the returned action (one alternative opens its form, several the filtered list) and the create context (`origin_po_id`, `default_requisition_id: false`). **Out of scope**: the create and the tax recompute. Evidence: `tests/alternative-create.test.ts`, after `test_07`. |
| `_get_alternative_values` | `58-87` | `computeAlternativeOrderValues`, `groupSupplierTemplateIdsByPartner` | **Ported** for the values decisions: one value per partner, origin date/user/address/origin, vendor purchase currency else company currency, vendor payment term, and the copied origin lines. Gaps: the supplier-info search, the partner/company resolution and the create. Evidence: `tests/alternative-create.test.ts`, after `test_07`, `test_11_alternative_po_from_po_with_requisition_id`, `test_12`, `test_create_alternatives_for_multiple_vendors`, `test_alternative_purchase_vendor_currency` and `test_payment_terms_for_alternative_rfq`. |
| `_get_alternative_line_value` | `89-99` | `computeAlternativeLineValues` | **Ported**: product, quantity, unit, display type and analytic distribution are copied; the name only for section/subsection/note lines or when the vendor has no specific description for the product template. Evidence: `tests/alternative-create.test.ts`, after `test_alternative_purchase_orders_with_vendor_specific_details`. |

## wizard/purchase_alternative_warning.py

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `po_ids`, `alternative_po_ids` fields | `9-10` | none | **Out of scope**: transient model many2many relation tables. |
| `action_keep_alternatives` | `13-14` | `planKeepAlternatives` | **Ported** for the plan (confirm the POs, cancel nothing). **Out of scope**: `button_confirm`. Evidence: `tests/alternative-warning.test.ts`. |
| `action_cancel_alternatives` | `16-19` | `planCancelAlternatives`, `selectAlternativeOrderIdsToCancel` | **Ported** for the selection: open alternatives that are not among the POs being confirmed are cancelled. **Out of scope**: `button_cancel` and `button_confirm`. Evidence: `tests/alternative-warning.test.ts`. |
| `_action_done` | `21-22` | context of both plans | **Ported** for the `skip_alternative_check: true` context. **Out of scope**: the confirm action. |

## static/src

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `FieldMany2ManyAltPOsRenderer.isCurrentRecord` | `widgets/purchase_order_alternatives_widget.js:8-10` | `isCurrentRecord` | **Ported**: the row is current when its resId equals the edited record's. Evidence: `tests/js-widgets.test.ts`. |
| `recordRowTemplate` and the Row xpath | `widgets/purchase_order_alternatives_widget.js:13`, `...xml` | `shouldShowUnlinkButton` | **Ported** for the decision: optional fields or an x2many action, and never on the current record. **Out of scope**: the Owl template inheritance. Evidence: `tests/js-widgets.test.ts`. |
| `FieldMany2ManyAltPOs.isMany2Many` | `widgets/purchase_order_alternatives_widget.js:27-29` | none | **Not ported**: a getter returning the constant `true`. |
| `FieldMany2ManyAltPOs.openRecord` | `widgets/purchase_order_alternatives_widget.js:36-43` | `shouldOpenRecord` | **Partial**: the "do not reopen the open record" decision is ported. **Out of scope**: the ORM call and the action service. Evidence: `tests/js-widgets.test.ts`. |
| `setup`, `updateBestFields` | `views/purchase_order_line_compare_list_renderer.js:9-35` | `selectCompareOrderId` | **Partial**: the `purchase_order_id || active_id` order selection is ported. **Out of scope**: the Owl proxy, the ORM call and the view-button handler. Evidence: `tests/js-widgets.test.ts`. |
| `getCellClass` | `views/purchase_order_line_compare_list_renderer.js:37-50` | `computeBestCellClassSuffix` | **Ported** for the decision: the ` text-success` suffix on the best price subtotal/company subtotal, best date and best unit price. The renderer's own classes are the caller's. Evidence: `tests/js-widgets.test.ts`. |
| `PurchaseOrderLineCompareListView` registry | `views/purchase_order_line_compare_list_view.js:6-11` | none | **Out of scope**: the JS view registry. |
| Stylesheet | `widgets/purchase_order_alternatives_widget.scss` | none | **Out of scope**: styling. |

## Gaps

- **Storage-backed behavior**: the `purchase.order.group` model and its
  table, the `purchase_group_id` field, the related-inverse
  `alternative_po_ids`, the two transient wizard models and their relation
  tables, and the stored `price_total_cc` compute are not ported.
- **Views, data, security and assets**: `views/purchase_views.xml`,
  `wizard/*.xml`, `data/purchase_alternative_demo.xml`,
  `security/ir.access.csv`, the backend asset bundle, the Owl components and
  the stylesheet are not ported.
- **Translations**: the `_` wrapping of the messages is not ported; the
  English literals are exported.
- **ORM semantics**: recordsets, the one2many inverse writes, context
  propagation, xmlid resolution, partner/company/currency/payment-term
  master data, the supplier-info search and seller selection, unit
  resolution and the tax recompute stay with the caller.
- **Unknown**: the exact ORM sequence behind linking already linked purchase
  orders (the tests assert the resulting group counts, not the individual
  writes), and the actual wizard screens.

## Verified versus unknown

**Verified** by `packages/addon-purchase-alternative/tests/`: group
implosion, link/create/merge plans and origin alternative creation; the
confirm warning selection and action; the compare and create action
dictionaries and domains; best tender lines by subtotal, date and unit price
across units and currencies, ties and skip rules; company-currency subtotal;
clear-quantity and choose-line plans; vendor product-template grouping; line
value name copying; order values per partner with currency and payment-term
fallback, no requisition and no lines without copy; the warning message with
its group gate, company fallback and source quirks; the alternative action
shapes and context; the warning cancel selection and plans; and the widget
decisions.

**Unknown**: the runtime ORM behavior, the actual wizard rendering, the
partner and seller search results, and the translated strings.
