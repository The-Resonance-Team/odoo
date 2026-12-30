# Purchase order behavior

Pure `purchase.order` and `purchase.order.line` computes live in
`packages/addon-purchase/lib/` and are exported from `@odoo/addon-purchase`.
The functions take plain values: no ORM, recordset, database or translation.
Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`odoo/addons/purchase/models/purchase_order.py` and
`purchase_order_line.py` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Seams

- **`pkg-tax`** (`packages/pkg-tax`): every monetary amount is its
  `computeBaseLinesTaxDetails` (Odoo `_add_tax_details_in_base_lines` plus
  `_round_base_lines_tax_details`) followed by `getTaxTotalsSummary` (Odoo
  `_get_tax_totals_summary`). A purchase line crosses the seam as a pkg-tax
  `BaseLineInput`; `purchase.order.line._prepare_base_line_for_taxes_computation`
  (`purchase_order_line.py:167-186`) is the caller's adapter and is not ported.
  The fiscal-position mapping of `_compute_tax_id` is pkg-tax's `mapTax`
  (`@odoo/pkg-tax/fiscal-position`).
- **`addon-product`** (`packages/addon-product`): the standard-price UoM
  conversion in the price-unit compute is `priceCompute` (`standard_price`
  with a UoM pair). The seller record (`_select_seller` /
  `product.supplierinfo._get_seller_info`, `product_supplierinfo.py:103-117`)
  is an `addon-product` gap: the caller resolves it and prepares the seller
  price.
- **`addon-uom`** (`packages/addon-uom`): `_compute_quantity` and
  `_compute_price` are `computeQuantity` / `computePrice`; `float_is_zero`
  is `floatIsZero`. Units, factors and the 'Product Unit' precision are
  caller-resolved.

## `purchase.order` method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_amount_all` | `32-48` | `computePurchaseOrderAmounts` | **Ported**: `amount_untaxed`, `amount_tax`, `amount_total` and `amount_total_cc` (the summary's company-currency total), display lines filtered. Evidence: `tests/order-amounts.test.ts`. |
| `_get_invoiced` | `50-68` | `computePurchaseOrderInvoiceStatus` | **Ported**: non-`purchase` orders are `no`, any non-zero `qty_to_invoice` is `to invoice`, all zero with bills is `invoiced`, else `no`; display lines are ignored and the 'Product Unit' precision is an input. Evidence: `tests/order-bill-status.test.ts`. |
| `_compute_tax_totals` | `300-318` | `computePurchaseOrderTaxTotals` | **Partially ported**: returns pkg-tax's full summary of the priced lines. Gaps: the no-company `tax_totals = False` branch and the formatted `amount_total_cc` display string (formatLang) are the caller's. Evidence: `tests/order-amounts.test.ts`. |
| `_compute_bill_matched_ratio` | `229-238` | `computePurchaseOrderBillMatchedRatio` | **Ported**: the ordered quantity is the base for `purchase_method == 'purchase'`, the received quantity otherwise; a zero base counts as zero; the mean is a percentage, 0 without product lines. Evidence: `tests/order-bill-status.test.ts`. |
| `_compute_invoice`, `action_bill_matching`, `action_view_invoice` | `74-82`, `770-788`, `1011-1039` | none | **Out of scope**: bill linkage and bill matching UI (#150). |
| `_compute_currency_rate` | `245-253` | none | **Gap**: the currency conversion rate needs the `res.currency` rate selection (pkg-currency has `selectRate`; the ORM date/company lookup is the caller's). |
| `_compute_amount_total_cc` | `255-258` | none | **Gap**: `amount_total / currency_rate` duplicates the field's declared compute `_amount_all`, which sets the same field from the tax summary; it is not wired to the field in this checkout. |
| `_compute_date_planned` | `260-269` | none | **Gap**: the earliest line `date_planned`; the line date compute is a gap too. |
| `_compute_currency_id` | `527-534` | none | **Gap**: partner purchase currency or company currency; partner property resolution is ORM/master data. |
| `_compute_tax_country_id` | `320-326` | none | **Gap**: fiscal-position country or company fiscal country; the tax filter it feeds is caller-resolved. |
| `_compute_document_tax_mode` | `543-551` | none | **Gap**: defaults the document tax mode from the company price-include setting; pkg-tax consumes `documentTaxMode` when the caller sets it. |
| `_compute_date_calendar_start`, `_compute_display_name`, `_compute_receipt_reminder_email`, `_compute_incoterm_id`, `_compute_incoterm_location`, `_compute_show_comparison`, `_compute_show_receive_button`, `_compute_purchase_warning_text`, `_compute_duplicated_order_ids`, `_fetch_duplicate_orders`, `_compute_access_url` | `223-227`, `240-243`, `271-279`, `281-291`, `293-298`, `328-333`, `335-340`, `342-352`, `354-361`, `363-378`, `380-419` | none | **Out of scope**: calendar/display fields, receipt reminder mail, incoterm master data, comparison and receive-button UI, purchase warnings, duplicate-order detection (raw SQL) and portal access URL. |
| `_check_order_line_company_id` | `207-221` | none | **Out of scope**: ORM constraint over product company branches. |
| `create`, `write`, `copy`, `onchange`, `_unlink_if_cancelled`, `_must_delete_date_planned`, `onchange_date_planned`, `onchange_partner_id`, `_compute_tax_id` | `424-553` | `web.writes.purchase-order.ts` (generic engine) | **Partial**: header values and `order_line` commands 0-6, stored totals, generic `create`/`write`/`copy`/`unlink`/`web_save`/`default_get`/safe-echo `onchange`, and the `_unlink_if_cancelled` (`476-479`) stored-state guard are served; see [Web write surface](#web-write-surface-purchaseorder-header--order_line). Sequence generation, approval checks, onchange handlers and the cancellation workflow are not ported. |
| `action_open_business_doc`, `_search_is_late`, `_get_domain_is_late`, `_get_report_base_filename` | `421-453`, `507-510` | none | **Out of scope**: actions, search domains and report naming. |
| `message_post`, `_message_mail_after_hook`, `_notify_get_recipients_groups`, `_notify_by_email_prepare_rendering_context`, `_track_log_get_default_subtype`, `action_rfq_send`, `_send_reminder_mail`, `send_reminder_preview`, `_send_reminder_open_composer`, `_get_orders_to_remind` | `553-621`, `623-676`, `1128-1209` | none | **Out of scope**: mail thread, notifications, RFQ mail and reminders. |
| `action_acknowledge`, `action_purchase_comparison`, `action_receive`, `_mark_rfqs_as_sent`, `button_approve`, `button_draft`, `button_confirm`, `button_cancel`, `button_lock`, `button_unlock`, `button_reset_date_order`, `_confirmation_error_message`, `_approval_allowed`, `_check_approval_allowed` | `678-768`, `1338-1351` | none | **Out of scope**: the order state machine, receipts and approval/authorization (#150). |
| `_prepare_down_payment_section_values`, `_create_downpayments`, `action_create_invoice`, `_prepare_invoice` | `790-824`, `826-899`, `988-1009` | none | **Out of scope**: downpayment sections and bill creation (#150). |
| `action_merge`, `_merge_po_post_process`, `_prepare_grouped_data` | `901-986` | none | **Out of scope**: RFQ merging. |
| `retrieve_dashboard` | `1041-1126` | none | **Out of scope**: dashboard aggregates. |
| `action_add_from_catalog`, `_get_action_add_from_catalog_extra_context`, `_get_catalog_currency`, `_get_product_catalog_domain`, `_is_readonly`, `_get_product_price_type`, `_get_product_catalog_product_data`, `_get_product_catalog_uom_data`, `_get_product_catalog_seller_data`, `_catalog_create_new_line`, `_get_product_catalog_default_unit_price`, `_has_sections` | `1211-1319` | none | **Out of scope**: product catalog UI and seller selection for the catalog. |
| `get_acknowledge_url`, `get_confirm_url`, `get_update_url`, `get_localized_date_planned`, `get_order_timezone`, `_update_date_planned_for_lines`, `_create_update_date_activity`, `_update_update_date_activity` | `1321-1415` | none | **Out of scope**: portal URLs, timezone display and mail activities. |
| `get_import_templates`, `_get_edi_builders`, `create_document_from_attachment` | `1417-1443` | none | **Out of scope**: import templates and EDI. |

## `purchase.order.line` method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_amount` | `152-165` | `computePurchaseLineAmount` | **Partially ported**: `price_subtotal`, `price_total` and `price_tax` from pkg-tax's rounded base line (document tax mode included when the caller sets it). Gap: `non_deductible_tax` needs the tax non-deductible amount, which pkg-tax does not expose (#70). Evidence: `tests/line-amount.test.ts`. |
| `_prepare_base_line_for_taxes_computation` | `167-186` | none | **Gap**: the caller prepares the pkg-tax base line (tax ids, quantity, partner, currency, rate, name, UoM). |
| `_compute_tax_id` | `192-199` | `computePurchaseLineTaxIds` | **Ported**: company-filtered supplier taxes mapped by the fiscal position through pkg-tax `mapTax`. Gaps: the fiscal position resolution (`order.fiscal_position_id` or `_get_fiscal_position(partner)`) and the company tax filter are ORM reads. Evidence: `tests/line-taxes.test.ts`. |
| `_compute_price_unit_discounted` | `201-204` | `computePurchaseLinePriceUnitDiscounted` | **Ported**. Evidence: `tests/line-price-unit.test.ts`. |
| `_compute_price_unit_product_uom` | `206-209` | `computePurchaseLinePriceUnitProductUom` | **Ported**: display and downpayment lines give Odoo's `False` (null; the Float stores 0.0), otherwise addon-uom's `computePrice` in the product unit. Evidence: `tests/line-uom.test.ts`. |
| `_compute_qty_invoiced` | `211-225` | `computePurchaseLineQtyInvoiced` | **Ported**: billed quantity is in_invoice minus in_refund, cancelled moves skipped unless legacy invoicing; `qty_to_invoice` follows the ordered or received quantity and is zero outside `purchase`. Gaps: the invoice-line filtering and the UoM conversion are the caller's (`_get_invoice_lines`, addon-uom). Evidence: `tests/line-invoice.test.ts`. |
| `_prepare_qty_invoiced` | `261-271` | inside `computePurchaseLineQtyInvoiced` | **Partially ported**: the in_invoice/in_refund aggregation and state test. Gap: the per-invoice-line UoM conversion (`product_uom_id._compute_quantity(..., round=False)`) is the caller's. |
| `_get_invoice_lines` | `273-284` | none | **Gap**: accrual-date and excluded-bill-line filtering is the caller's. |
| `_compute_price_subtotal_to_invoice` | `241-244` | `computePurchaseLinePriceSubtotalToInvoice` | **Ported**. Evidence: `tests/line-amount.test.ts`. |
| `_compute_qty_to_invoice_raw` | `246-249` | `computePurchaseLineQtyToInvoiceRaw` | **Ported**. Evidence: `tests/line-invoice.test.ts`. |
| `_compute_price_unit_and_date_planned_and_name` | `555-610` | `computePurchaseLinePriceUnit` | **Partially ported**: every skip branch (no product, billed, no company, `skip_uom_conversion`, manual technical price), the no-seller manual-price guard with `_has_vendor_pricelist`, the standard-price branch (addon-product `priceCompute` then tax fix, currency conversion and tax-mode adaptation callbacks, in Odoo's order), and the seller branch (prepared seller price and discount). Gaps: `date_planned` and `name` are set by the same method but not ported; the seller record and the tax/currency callbacks are caller-supplied. Evidence: `tests/line-price-unit.test.ts`. |
| `_reset_price_unit` | `612-618` | inside `computePurchaseLinePriceUnit` | **Ported**: the result sets both `priceUnit` and `technicalPriceUnit`. |
| `_compute_product_uom_qty` | `660-665` | `computePurchaseLineProductUomQty` | **Ported**: addon-uom `computeQuantity` when the line unit differs from the product unit, else the quantity unchanged. Evidence: `tests/line-uom.test.ts`. |
| `_get_gross_price_unit` | `667-683` | none | **Gap**: discount, tax `compute_all(total_void)` at `round_globally` and UoM factor inversion; pkg-tax does not expose `total_void`. |
| `_compute_selected_seller_id`, `_get_seller_info`, `_get_date_planned`, `_compute_allowed_uom_ids`, `_suggest_quantity`, `_get_select_sellers_params`, `_get_rounding` | `339-346`, `484-502`, `547-553`, `756-772`, `928-946` | none | **Gap**: seller/vendor pricelist selection, lead-time date planning and allowed-UoM resolution; `addon-product` has no supplier-info port. |
| `_compute_label`, `_inverse_label`, `_get_product_display_name`, `_compute_display_name`, `_get_product_purchase_description` | `227-239`, `620-658`, `774-786` | none | **Gap**: label/description assembly needs the seller display name and translation; the description is an input elsewhere. |
| `_compute_parent_id` | `685-704` | none | **Out of scope**: section/subsection parent for the UI. |
| `_compute_matched_invoice_count`, `action_open_invoices` | `188-190`, `736-754` | none | **Out of scope**: bill linkage and bill views (#150). |
| `_compute_qty_invoiced_at_date`, `_compute_qty_received_at_date`, `_compute_amount_to_invoice_at_date`, `_get_qty_to_invoice_at_date`, `_get_accrual_domain`, `_search_prepaid_expense`, `_search_bill_to_receive`, `_get_accrual_line_ids`, `_date_in_the_past` | `252-259`, `308-315`, `348-421`, `882-886` | none | **Out of scope**: accrual entries and their at-date quantities. |
| `_compute_qty_received_method`, `_compute_qty_received`, `_prepare_qty_received`, `_inverse_qty_received`, `_track_qty_received` | `292-337`, `891-902` | none | **Out of scope**: receipts (stock moves and manual received quantities). |
| `_compute_analytic_distribution`, `_validate_analytic_distribution` | `504-515`, `904-912` | none | **Out of scope**: analytic distribution. |
| `write`, `_unlink_except_purchase` | `446-481` | `web.writes.purchase-order.lines.ts:guardPurchaseLineCommand` | **Partial, source-backed unit and independent PostgreSQL/HTTP evidence**: immutable normalized `display_type` and current-owner deletion checks through the parent `order_line` command path only; see [wave 93 scope and ordering limits](#purchase-line-safety-wave-93). Direct line writes/unlink remain unsupported. |
| `create`, `_prepare_add_missing_fields`, `_prepare_purchase_order_line`, `_prepare_account_move_line` | `424-444`, `788-873` | none | **Out of scope**: direct line ORM/DML, procurement line preparation and bill creation (#150). |
| `onchange_product_id`, `_product_id_change` | `517-545` | none | **Out of scope**: onchange handlers. |
| `action_add_from_catalog`, `_get_quantity_field`, `_get_product_uom_field`, `_get_catalog_unit_price`, `_can_be_unlinked_from_catalog`, `_update_catalog_quantity` | `706-734` | none | **Out of scope**: product catalog UI. |
| `_convert_to_middle_of_day`, `_update_date_planned`, `action_open_order`, `_merge_po_line`, `_get_section_totals`, `_get_section_lines` | `875-880`, `888-889`, `914-952` | none | **Out of scope**: timezone conversion, date updates, actions, RFQ merging and section totals UI. |

## Web write surface: `purchase.order` header + `order_line`

`apps/api/src/web/web.writes.purchase-order.ts` and
`apps/api/src/web/web.writes.purchase-order.totals.ts` serve the `purchase.order`
write surface through the generic engine (`web.writes.ts`), with `order_line`
declared as a `One2ManyWrites` relation over `PurchaseOrderLine.orderId` and a
minimal `purchase.order.line` read descriptor
(`web.models.purchase-order-line.ts`). See also
[Web write surface](web-write.md). Status: **verified by fake-delegate unit
tests** (`apps/api/src/web/web.writes.purchase-order*.spec.ts`), not a
differential against a running Odoo 20.

- **Line totals** (`purchase_order_line.py:152-165`, `_compute_amount`): on any
  header create/write and after any `order_line` command list,
  `syncPurchaseOrderTotals` builds one `@odoo/pkg-tax` base line per
  `PurchaseOrderLine` from `price_unit`, `product_qty`, `discount`,
  `document_tax_mode` and `PurchaseOrderLineTax -> AccountTax`, then calls
  `computePurchaseLineAmount` to store `price_subtotal`, `price_total` and
  `price_tax = price_total - price_subtotal`.
- **Order totals** (`purchase_order.py:32-48`, `_amount_all`):
  `computePurchaseOrderAmounts` sums the non-display lines through the pkg-tax
  summary and stores `amount_untaxed`, `amount_tax`, `amount_total` and
  `amount_total_cc` on `PurchaseOrder`. `_compute_tax_totals`
  (`purchase_order.py:300-318`) is the same summary and is not projected as a
  `tax_totals` field here.
- **Exact tax limits (intentional)**: only `AccountTax.amountType = 'percent'`
  rows joined through `PurchaseOrderLineTax` are supplied; `fixed`,
  `division`, `code` and `group` taxes are skipped rather than guessed.
  Fiscal positions, repartition lines, rate versions, `non_deductible_tax`
  (`purchase_order_line.py:161-165`), cash rounding, document-tax-mode
  derivation (`purchase_order.py:543-551`), currency conversion
  (`_compute_currency_rate`, :245-253), `date_planned`/`uom_id` derivation,
  seller/vendor pricelists and `round_globally` are not modelled (`rate: 1`,
  document currency only). `company.taxCalculationRoundingMethod` has no
  column in the schema, so `'round_per_line'` is used; currency
  rounding/decimal places come from `PurchaseOrder.currency` or
  `PurchaseOrder.company.currency` with a `0.01` / `2` fallback. Tax groups
  come from `AccountTaxGroup` (`name`, `sequence`, `preceding_subtotal`,
  `pos_receipt_label`), with a synthetic group when a tax has no group row.
  `document_tax_mode` is stored on `PurchaseOrder` (NOT NULL, defaulted to
  `'tax_excluded'` on create); it is not writable through the header write.
- **Parent deletion guard** (`purchase_order.py:475-479`, `_unlink_if_cancelled`):
  `beforeUnlink: assertPurchaseOrderUnlinkable` (`web.writes.order-unlink.ts`)
  reads each target's stored `state` inside the unlink transaction, before
  `deleteMany`, and rejects the whole batch when any id is missing or its
  state is not `cancel` (`draft`, `sent`, `to approve` and `purchase` are
  refused). Odoo's message,
  `"In order to delete a purchase order, you must cancel it first."`,
  is returned as HTTP 400 `BadRequestException` with a
  ` (purchase.order <id>)` suffix; a missing row returns 400
  `"purchase.order record <id> not found"`. Empty id lists remain a no-op
  and duplicate ids do not cause false rejection. Missing/null/unknown stored
  state fails closed; Odoo's behavior for such rows is not verified here.
  Create still defaults to `draft` and the cancellation workflow is not
  available in the generic surface, so a stored cancelled fixture is required
  for valid deletion. Evidence:
  `apps/api/src/web/web.writes.purchase-order.unlink.spec.ts`
  (fake-delegate transactional `callModel` specs over both `unlink` and
  `web_unlink`, checking that rejected batches leave parents and lines
  untouched). Those specs alone are not a real-PostgreSQL cascade or
  concurrency check. A separate coordinator smoke run verified the state
  matrix, batch rollback and own-line cascades with real PostgreSQL and HTTP;
  see [wave 91 smoke evidence](web-write.md#coordinator-postgresql-and-http-smoke-wave-91).
- **Unknown**: differential amounts against a live Odoo 20 for multi-currency,
  cash rounding, `round_globally`, tax groups with preceding subtotals and
  locale-specific rounding; the ORM recompute dependency graph
  (`@api.depends`) is replaced by the synchronous transaction hooks.

### Purchase line safety (wave 93)

Scope: `purchase.order.order_line` commands through the existing generic
parent `create`/`write`/`web_save` path. The relation now registers
`guardCommand: guardPurchaseLineCommand` from
`apps/api/src/web/web.writes.purchase-order.lines.ts`. No direct
`purchase.order.line` create/write/unlink surface is enabled. Parent deletion
still requires stored `cancel`; no confirmation, cancellation or state-write
workflow is added. Totals hooks, affected-parent collection, session policy
and the interactive transaction are unchanged.

Pinned source read for this wave: clean `odoo-old` at
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`:

- `addons/purchase/models/purchase_order_line.py:446-449`: reject any real
  `display_type` change in **every** order state. Product-to-note,
  note-to-product and section/subsection type changes are refused with 400
  and Odoo's English message. An unchanged type remains writable together
  with unrelated line values. Explicit `false` and `null` both normalize to
  stored `null` for the product type. The narrow `nullableColumns` relation
  metadata has `displayType` as its only production opt-in; non-opted-in,
  translated and non-selection values retain existing validation, including
  rejection of `undefined`, and `requiredColumns` is checked after conversion.
- `purchase_order_line.py:476-481`: reject deletion of a non-display line only
  when its **current owning order's stored state** is `purchase`.
  `line_section`, `line_subsection` and `line_note` are deletable there.
  Normal lines are deletable in `draft`, `sent`, `to approve` and `cancel`.
  The pin has no `done` purchase state; no obsolete done-state rule is added.
- `purchase_order.py:121`, `purchase_order_line.py:66`,
  `odoo/orm/commands.py:11-140` and
  `odoo/orm/fields_relational.py:1029-1118`: DELETE(2) and cascade UNLINK(3)
  delete the explicit row, including a foreign-owner row. CLEAR(5) deletes
  current selected-parent children. SET(6) deletes only children not retained.
  The guard uses those actual executor predicates and transaction-backed line
  `orderId`/`displayType` and parent `state` reads immediately before deletion,
  not outer request ids or stale related line state. Earlier created or moved
  lines are included. A retained/added SET line is not a deletion target.

**Intentional stricter corruption validation**: missing explicit ids fail
existing relation-id validation; a row removed by an earlier command also
fails closed on a later explicit deletion. Missing/invalid line ids, display
types, owner ids, missing owner rows and missing/null/unknown stored owner
states reject the transaction, including for a display line. These are
validation safeguards, not verified Odoo behavior for corrupt rows. No
optimistic state/type default is used. Header changes, earlier line edits,
creates, moves and allowed deletions roll back when a later guard rejects.

**Known command-ordering gap, not end-to-end parity**:
`One2many.write_batch` runs UPDATE immediately but queues CREATE/DELETE,
cascade unlink and LINK work; `flush()` deletes before creates and pending
links (`fields_relational.py:1052-1081`). The rewrite keeps its existing
immediate command-by-command executor. Therefore:

- UPDATE of `order_id` to a draft owner followed by DELETE uses the new owner
  in both source order and rewrite order. There is no old-parent lock,
  membership rule or blanket LINK/SET prohibition.
- LINK to a draft owner followed by DELETE is allowed by the rewrite after
  the move; the pinned source instead checks deletion before that pending
  link and can reject a line still owned by a `purchase` order.
- DELETE/UNLINK before a later UPDATE away from a `purchase` owner is rejected
  immediately by the rewrite; the source can run the UPDATE before flushing
  deletion and then see the new owner. This is a stricter ordered outcome.
- CREATE or LINK sets `allow_full_delete = False` in Odoo, so a later
  CLEAR/SET skips its removal side even during an existing-parent write
  (`:1087-1117`). The rewrite still executes that removal: an earlier-created
  or moved product now on a purchase order is protected; a created display
  line can be removed. This wave does not change generic batching semantics.

**Regression evidence (transactional unit doubles only)**:

- Permanent `callModel` DELETE/header-rollback regression in
  `web.writes.purchase-order.lines.spec.ts`: **red 0 pass / 1 fail** because
  the dispatcher returned `true`; then **green 1 pass / 0 fail**.
- False/null unchanged-type regressions: **red 0 pass / 2 fail**, then
  **green 2 pass / 0 fail**. Product-to-note then DELETE bypass regression:
  **red 2 pass / 1 fail** with those normalization tests present, then
  **green 1 pass / 0 fail** when selected alone.
- `bun test --check ./src/web/web.writes.purchase-order*.spec.ts
  ./src/web/web.writes.relations.nullable.spec.ts` in `apps/api`:
  **280 pass / 0 fail / 610 expects across 9 files**. This covers write and
  web_save; commands 2/3/5/6; the allowed state/type matrix; mixed parents,
  foreign targets, retained SET lines, current-owner reparenting, ordered
  create/update/link cases, rollback, corrupt data and unchanged direct-line
  read-only policy. The fake now supplies the real nullable create default
  and stored owner for reads; pre-existing positive deletion fixtures use a
  real draft owner rather than impossible null ownership.

Ordered workspace gates: `bun fmt`, root `bun run lint`, root `bun run check`,
`apps/api` `bun run test`, `apps/web` `bun run test`, and root
`bun run format:check` all exited **0**. Root check reported **628 successful
tasks (627 cached)**; the changed API check ran without type errors. Remote
cache contact returned a non-fatal 402 warning, so this is not fresh remote-cache
proof. API tests: **1028 pass / 0 fail / 2211 expects across 122 files**,
including existing sales/account/partner coverage. Web tests: **89 pass /
0 fail / 1043 expects across 12 files**. Worker-local ignored Prisma client generation
was required and succeeded with inert generation-only URLs; generation did
not open a database, and no generated/schema/migration/dependency output is included.

#### Independent integration verification (wave 93)

The coordinator reviewed worker commit
`9b924c6e71fceb85a677c023c151580c4981674a` and integrated it as
`636433333980de3e4d38254c7b92bcdabdfd8f12`. No frontend, copied client,
package, schema, migration or dependency file changed.

- The same three PostgreSQL regression checks ran against archived API
  sources from the Wave 92 base
  `9af22ebc543216d61b2e2f821b4a768542754961`, then the integrated backend:
  **0/3 before, 3/3 after**. Before the fix, protected DELETE and a
  product-to-note-then-DELETE sequence both succeeded; an unchanged `false`
  type was rejected. The bypass payload used zero price/quantity and the
  nullable stored UoM quantity, so it satisfied the unchanged storage checks.
  This is evidence for the current minimal parent-command surface, not a
  complete Odoo purchase-line creation workflow.
- The independent PostgreSQL suite passed **361/361 cases**. It covers the
  five stored parent states, product/null and three display types, write and
  web_save, commands 2/3/5/6, foreign owners, mixed parents, retained SET
  rows, moves with old/new totals, ordered create/update/link/remove
  sequences, type changes and normalization, direct-line read-only policy,
  anonymous writes, and late-FK/header/line rollback. Three cases check
  storage constraints and one checks an untouched captured sentinel.
- The HTTP suite passed **367/367 cases** in six real-login batches
  (**70 + 70 + 70 + 70 + 70 + 17**). It made **363 dispatcher requests**
  across plain/URL call_kw and call_button; four cases use database-only
  constraint/sentinel assertions. It includes eight anonymous forged-uid
  refusals. Fresh owned API processes kept each batch below the unchanged
  rate limit; no guard, provider or response was mocked.
- All six sessions were logged out. The same old cookies then failed
  **24/24 write probes with 403**, covering all four dispatcher variants
  after each logout. With these probes, the HTTP run made **387 dispatcher
  requests**: **232 x 201**, **121 x 400**, **32 x 403** and **2 x 500**.
  The two 500 responses are deliberately induced late missing-order FK
  failures: rollback passed, but error translation remains an existing gap.
  Successful dispatcher requests still return 201 rather than Odoo's 200.
- Null stored parent states were tested through real command guards.
  PostgreSQL refused unknown state/display values and missing owner FKs
  without changing constraints. Missing/invalid persisted owner/type cases
  that storage cannot represent retain unit-double evidence only; the
  storage checks are not proof of guard behavior on corrupt rows.
- Cleanup used captured ids and verified fixture identities before deleting
  them. The PostgreSQL suite checked **408 captured orders / 403 line ids**;
  the final HTTP suite checked **419 orders / 414 line ids**. No captured
  rows remained. A final read-only name scan found **0 orders / 0 lines**
  for this QA prefix. All six owned API PIDs exited, port 3000 was clear,
  and the shared Docker PostgreSQL service remained healthy.

Integrated gates passed: formatting, root lint, root check, API and web
suites, format check, package boundaries and root workspace tests. API:
**1028/1028**; web: **89/89**; focused purchase/nullable tests:
**280/280 / 610 expects across 9 files**. A direct API `bun run check`
reported no type errors in **2,379 files**; this was not only a Turbo cache
replay. Root check reported **628/628 cached tasks**, workspace tests
**628/628 successful tasks (627 cached)**, and boundaries found no violations
across **10,640 modules / 22,982 dependencies**. The workspace test run's
remote-cache 402 warning was non-fatal and does not establish remote-cache
availability.

The independent runners and logs are local, one-off QA resources under
`/tmp/opencode/wave93-*`, not a new permanent database integration suite.
The committed callModel regressions remain the repeatable CI coverage.
These runs test this rewrite through PostgreSQL and HTTP; they are not
browser evidence or a differential against a running Odoo instance.
Sales line exceptions (`addons/sale/models/sale_order_line.py:1979-2014`),
approval/cancellation workflows, full ACL/record rules, company boundaries,
comodel domains, procurement/receipt/billing effects and concurrent state or
ownership changes remain outside this wave. The existing transaction alone
is not a row-locking or concurrency proof.

### Inverse UPDATE destination totals correction (wave 95 follow-up)

**Fixed, unit- and independently runtime-verified pre-existing gap**: parent-command UPDATE(1) `order_id`
could move a line outside the selected orders while omitting its destination
from `syncPurchaseOrderTotals`. The shared executor now collects the stored
inverse after successful inverse UPDATEs, retaining old/intermediate/final owners
for same-transaction line, order and company-currency totals. No purchase guard,
tax arithmetic, command ownership or immediate command ordering changed.

`web.writes.relations.destinations.spec.ts` exercises both dispatcher methods,
external destinations, source-only/mixed/unrelated selections, A->B->C,
unchanged/omitted inverses, intermediate totals, late purchase-owner deletion
refusal and destination-compute rollback. Cross-path exact counts and unit-only
limits are recorded in [the web-write correction](web-write.md#inverse-update-affected-parent-correction-wave-95-follow-up).
Odoo deferred-batching differences above remain intentional. Independent Wave
95 PostgreSQL/HTTP correction checks now verify external purchase destinations
with source/destination/unrelated selections and one-/two-hop transfers. Exact
before/after counts, captured cleanup and limits are in the
[canonical runtime evidence](sale-order.md#independent-verification-after-the-correction-2026-12-30).
The completed purchase wave 93 and sales wave 94 evidence is unchanged.

## Intentional differences

- Odoo's `False` is `null` for many2one-like and nullable values (the
  product-uom price of a display line); a Float field stores it as 0.0.
- Tax ids, products, units and other record ids are opaque (`number | string`)
  or caller-resolved records, following `pkg-tax` and `addon-uom`.
- Labels and descriptions are English: translation (`env._`) is not ported.
- The currency, company, tax definitions, rates, dates and decimal precision
  are plain inputs; Odoo reads them from the environment.

## Verified versus unknown

**Verified** by `packages/addon-purchase/tests/` (64 tests, 76 expects across 7
files): order amounts and company-currency total for excluded, included and
mixed taxes, a discount and display-line filtering; tax totals summary; invoice
status from quantities to invoice with the precision threshold, bills, returns
and display lines; bill matched ratio for ordered and delivered policies and a
zero base; line amounts with excluded, included, document-tax-mode and several
taxes, and the invoiced subtotal share; tax ids with fiscal positions and no
company default tax; product-UoM quantity conversion and rounding, and the
product-UoM price; price-unit skip branches, manual-price guard, vendor
pricelist, standard-price callback order, seller price and discount, and the
discounted price; billed quantities for ordered/delivered policies, returns,
cancelled and legacy bills.

**Unknown**: ORM compute/store/depends wiring and recompute triggers, context
values, the actual seller selection and vendor pricelist engine, the
tax-included fix and document-tax-mode adaptation implementations, bill
matching, receipts, translations, and the values in an installed database. No
differential run against a live Odoo is included.

Evidence: `odoo-old/addons/purchase/models/purchase_order.py`,
`odoo-old/addons/purchase/models/purchase_order_line.py`,
`odoo-old/addons/purchase/tests/test_purchase.py`,
`odoo-old/addons/purchase/tests/test_purchase_invoice.py`, and the tests under
`packages/addon-purchase/tests/`.
