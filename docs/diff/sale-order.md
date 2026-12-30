# Sale order behavior

Pure `sale.order` and `sale.order.line` computes live in
`packages/addon-sale/lib/` and are exported from `@odoo/addon-sale`. The
functions take plain values: no ORM, recordset, database or translation.
Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`odoo/addons/sale/models/sale_order.py` and
`sale_order_line.py` unless stated otherwise).

"Verified against source" means the listed unit tests assert the behavior
derived from the cited source; it is not a differential claim against a running
Odoo.

## Seams

- **`pkg-tax`** (`packages/pkg-tax`): every monetary amount is its
  `computeBaseLinesTaxDetails` (Odoo `_add_tax_details_in_base_lines` plus
  `_round_base_lines_tax_details`) followed by `getTaxTotalsSummary` (Odoo
  `_get_tax_totals_summary`). A sale line crosses the seam as a pkg-tax
  `BaseLineInput`; `sale.order.line._prepare_base_line_for_taxes_computation`
  (`sale_order_line.py:1063-1095`) is the caller's adapter and is not ported.
  The fiscal-position mapping of `_compute_tax_ids` is pkg-tax's `mapTax`
  (`@odoo/pkg-tax/fiscal-position`).
- **`addon-product`** (`packages/addon-product`): the pricelist price
  arithmetic is `computePricelistItemPrice` and the discount test is
  `isDiscountRule`. The pricelist rule engine `_get_product_rule`
  (`product_pricelist.py:140-152`) is a gap there, so
  `_compute_pricelist_item_id` takes a resolver callback.

## `sale.order` method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_priced_lines` | `722-723` | the `displayType` filter in `computeSaleOrderAmounts` / `computeSaleOrderTaxTotals` | **Ported** (a display line is not priced). |
| `_compute_amounts` | `726-741` | `computeSaleOrderAmounts` | **Ported** for `amount_untaxed`, `amount_tax` and `amount_total`, read from the pkg-tax summary. Gap: the sale line base-line preparation and the early-payment lines are the caller's (see below). Evidence: `tests/order-amounts.test.ts`. |
| `_add_base_lines_for_early_payment_discount` | `743-780` | none; `earlyPaymentDiscountLines` input | **Gap**: the caller builds the mixed early-payment base lines. The totals function applies them exactly like priced lines when supplied. |
| `_compute_invoice_status` | `865-917` | `computeSaleOrderInvoiceStatus` | **Ported** for the pure status logic: non-`sale` orders are `no`, closed invoicing is `invoiced`, and the line-status grouping, special-line filtering and upselling branches follow Odoo. The line statuses, `_can_be_invoiced_alone` and the downpayment/display domain values are inputs. Evidence: `tests/order-invoice-status.test.ts`. |
| `_compute_tax_totals` | `1182-1194` | `computeSaleOrderTaxTotals` | **Ported**: returns pkg-tax's full tax totals summary. Evidence: `tests/order-amounts.test.ts`. |
| `_unlink_except_draft_or_cancel` | `1490-1499` | `beforeUnlink: assertSaleOrderUnlinkable` in `apps/api/src/web/web.writes.sale-order.ts` | **Ported** for the stored state rule: only `draft` and `cancel` are deletable; `sent` and `sale` raise HTTP 400 with Odoo's message. Evidence: `apps/api/src/web/web.writes.sale-order.unlink.spec.ts`. |

## `sale.order.line` method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_name` | `524-539` | `computeSaleLineName` | **Partially ported**: the branch dispatch and the multiline join of `_get_sale_order_line_multiline_description_sale` (`:541-569`). The variant description (`:571-619`) and downpayment description (`:621-651`) are inputs; translation (`env._`) is not ported. Evidence: `tests/line-name.test.ts`. |
| `_compute_product_uom_qty` | `686-690` | `computeSaleLineProductUomQty` | **Ported**. Evidence: `tests/line-uom.test.ts`. |
| `_compute_product_uom_id` | `692-701` | `computeSaleLineProductUomId` | **Ported**. Gap: `product.template._default_uom_id()` needs the `uom` data record (an `addon-product` gap), so the caller passes the unit UoM. Evidence: `tests/line-uom.test.ts`. |
| `_compute_tax_ids` | `716-752` | `computeSaleLineTaxIds` | **Partially ported**: combo lines get none, product taxes or the company sale tax are selected, and the fiscal position maps them through pkg-tax `mapTax`. Gaps: the per-company grouping and tax cache (`:718-743`) are ORM state, and the `recompute_unit_price_on_tax_change` trigger (`:745-749`) is a context side effect. Evidence: `tests/line-taxes.test.ts`. |
| `_compute_pricelist_item_id` | `758-768` | `computeSaleLinePricelistItemId` | **Partially ported**: the no-product/display/no-pricelist guards and the `_get_pricelist_kwargs` (`:906-913`, quantity or 1.0). Gap: `product.pricelist._get_product_rule` is not ported in `addon-product`; the caller resolves the rule. Evidence: `tests/line-pricelist.test.ts`. |
| `_compute_price_unit` | `770-807` | `computeSaleLinePriceUnit` | **Partially ported**: every skip branch (no order, downpayment, global discount, invoiced quantity, cost-reinvoice expense), the manual-price test through pkg-currency `compareCurrencyAmounts`, the forced-recompute branches, the product/UoM zero case, and the display-price reset. Gaps: the tax-included adaptation of `_reset_price_unit` (`:835-850`) is a callback, and the combo item price (`:915-1012`) is not ported. Evidence: `tests/line-pricelist.test.ts`. |
| `_get_display_price_ignore_combo` | `870-890` | inside `computeSaleLinePriceUnit` | **Partially ported**: the pricelist price, the `_show_discount` test (sale `product_pricelist_item.py:9-14`, plain discount at `product_pricelist_item.py:312-320`) and `max(base_price, pricelist_price)`. Gap: `_compute_price_before_discount` (an `addon-product` gap) is an input. |
| `_compute_amount` | `1079-1089` | `computeSaleLineAmount` | **Ported**: `price_subtotal`, `price_total` and `price_tax` from pkg-tax's rounded base line. Evidence: `tests/line-amount.test.ts`. |
| `_compute_discount` | `1015-1048` | none | **Out of scope**: discount derivation is an onchange/UI field, not in this slice. |
| `_compute_invoice_status` | `1398-1437` | none; line statuses are an input of the order compute | **Gap**: the line status follows `qty_to_invoice` (`:1360-1396`) from delivered and invoiced quantities; this slice consumes it but does not port it. |
| `_can_be_invoiced_alone` | `1439-1449` | `canBeInvoicedAlone` input | **Gap**: the caller resolves the discount product. |
| `_prepare_base_line_for_taxes_computation` | `1063-1095` | none | **Gap**: the caller prepares pkg-tax base lines (tax records, partner, rate, document tax mode, special type). |

## Read flow: sale order -> deliveries -> invoices

`apps/api/src/sale-flow-read/` (`SaleFlowReadService`, no route, not
registered in AppModule) reads one sale order by id through the Prisma client
and returns one typed flow object:

- **order**: the `sale_order` row with its lines. `invoice_status` is recomputed
  with `computeSaleOrderInvoiceStatus` from the stored line statuses,
  `invoicing_closed`, and `_can_be_invoiced_alone` resolved against
  `CompanySale.sale_discount_product_id`; the stored status is returned beside
  it. Amounts are the stored `amount_untaxed`, `amount_tax` and `amount_total`
  columns.
- **deliveries**: the `stock_picking` rows whose `sale_id` sidecar is the order
  (`sale.order.picking_ids` in `sale_stock`), each with its moves. The picking
  state is `computePickingState` over the stored moves, next to the stored
  state.
- **invoices**: the distinct `account_move` rows reached through the order
  lines' `sale_order_line_invoice_rel` invoice lines, restricted to
  `out_invoice`, `out_refund` and `out_receipt` like `_get_invoiced`
  (`isSaleDocument` is not a public `addon-account` entry point, so the set is
  applied in the query). Totals are `computeMoveAmounts` over the stored move
  lines.

Status and evidence: **verified** on a disposable PostgreSQL 19 database with
the full migration replay (`sale-flow-read.integration.ts`, 5 tests, 21
expects): a confirmed order with a done delivery and a posted invoice
(computed invoice status `to invoice`, picking state `done`, invoice totals
100 + 10 = 110), an `entry` move linked to the same order line excluded from
the invoices, an order without deliveries, a cancelled order with a cancelled
delivery, a missing id reading as null, and a malformed id rejected before the
database. It is not a differential against a running Odoo.

**Unknown / gaps**: the order amount recompute needs the sale line base-line
adapter (`_prepare_base_line_for_taxes_computation`), which is not ported, so
the stored amounts are returned; `delivery_status` is the stored column
(`sale_stock`'s `_compute_delivery_status` is not ported); invoice tax totals,
payment state and residuals are not recomputed; company record rules and
access rights are not modelled; and the refund search mentioned in
`_get_invoiced`'s comment is limited to the order line invoice links, like the
code itself.

## Web write surface: `sale.order` header + `order_line`

`apps/api/src/web/web.writes.sale-order.ts` and
`apps/api/src/web/web.writes.sale-order.totals.ts` serve the `sale.order` write
surface through the generic engine (`web.writes.ts`), with `order_line` declared
as a `One2ManyWrites` relation over `SaleOrderLine.orderId` and a minimal
`sale.order.line` read descriptor (`web.models.sale-order-line.ts`). See also
[Web write surface](web-write.md). Status: **verified by fake-delegate unit
tests** (`apps/api/src/web/web.writes.sale-order*.spec.ts`), not a differential
against a running Odoo 20.

- **Line totals** (`sale_order_line.py:1079-1089`, `_compute_amount`): on any
  header create/write and after any `order_line` command list,
  `syncSaleOrderTotals` builds one `@odoo/pkg-tax` base line per
  `SaleOrderLine` from `price_unit`, `product_uom_qty`, `discount`,
  `document_tax_mode` and `SaleOrderLineTax -> AccountTax`, then calls
  `computeSaleLineAmount` to store `price_subtotal`, `price_total` and
  `price_tax = price_total - price_subtotal`.
- **Order totals** (`sale_order.py:722-723` `_get_priced_lines`, `726-741`
  `_compute_amounts`): `computeSaleOrderAmounts` sums the non-display lines
  through the pkg-tax summary and stores `amount_untaxed`, `amount_tax` and
  `amount_total` on `SaleOrder`. `_compute_tax_totals` (`sale_order.py:1182-1194`)
  is the same summary and is not projected as a `tax_totals` field here.
  `_amount_by_group` does not exist in the pinned Odoo 20 source.
- **Exact tax limits (intentional)**: only `AccountTax.amountType = 'percent'`
  rows joined through `SaleOrderLineTax` are supplied; `fixed`, `division`,
  `code` and `group` taxes are skipped rather than guessed. Fiscal positions,
  repartition lines, rate versions, cash rounding, early-payment discounts
  (`sale_order.py:743-780`), global discounts, down payments, combo items and
  multi-currency conversion are not modelled (`rate: 1`, document currency
  only). `company.taxCalculationRoundingMethod` has no column in the schema,
  so `'round_per_line'` is used; currency rounding/decimal places come from
  `Company.currency` with a `0.01` / `2` fallback. Tax groups come from
  `AccountTaxGroup` (`name`, `sequence`, `preceding_subtotal`,
  `pos_receipt_label`), with a synthetic group when a tax has no group row.
  `document_tax_mode` is stored on `SaleOrder` (NOT NULL, defaulted to
  `'tax_excluded'` on create); there is no company tax-mode column to derive
  Odoo's `_compute_document_tax_mode` from.
- **Parent deletion guard** (`sale_order.py:1490-1499`, `_unlink_except_draft_or_cancel`):
  `beforeUnlink: assertSaleOrderUnlinkable` (`web.writes.order-unlink.ts`)
  reads each target's stored `state` inside the unlink transaction, before
  `deleteMany`, and rejects the whole batch when any id is missing or its
  state is not `draft` or `cancel` (`sent` and `sale` are refused). Odoo's
  message,
  `"You can not delete a sent quotation or a confirmed sales order. You must first cancel it."`,
  is returned as HTTP 400
  `BadRequestException` with a ` (sale.order <id>)` suffix; a missing row
  returns 400 `"sale.order record <id> not found"`. Empty id lists remain a
  no-op and duplicate ids do not cause false rejection. Missing/null/unknown
  stored state fails closed; Odoo's behavior for such rows is not verified
  here. Evidence: `apps/api/src/web/web.writes.sale-order.unlink.spec.ts`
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
## Intentional differences

- Odoo's empty recordset (`False`) is `null` for many2one-like values, and
  `false` is an empty tax list (`[]`) for `tax_ids`.
- Tax ids and other record ids are opaque (`number | string`), following
  `pkg-tax`; the caller owns the records.
- Labels are English: `"Option for: ${name}"` is not translated.
- The currency, company, tax definitions, rates and dates are plain inputs;
  Odoo reads them from the environment.

## Verified versus unknown

**Verified** by `packages/addon-sale/tests/` (59 tests, 75 expects across 7
files): order amounts and tax totals for one and several lines with
excluded and included taxes, mixed modes, a discount, display-line filtering
and early-payment lines; line amounts with one, several and included taxes;
invoice status from delivered/invoiced quantities, upselling, discount-only
lines, closed invoicing and ignored lines; name assembly; UoM quantity and id;
tax ids with fiscal positions; pricelist item guards, kwargs and quantity
breaks; price-unit manual/skip/reset branches and display-price selection.

**Unknown**: ORM compute/store/depends wiring and recompute triggers, context
values, the actual pricelist rule engine and base-price computation, tax
adaptation between document modes, combo and combo-item pricing, downpayment
invoice-reference formatting, translations, and the values in an installed
database. No differential run against a live Odoo is included.

Evidence: `odoo-old/addons/sale/models/sale_order.py`,
`odoo-old/addons/sale/models/sale_order_line.py`,
`odoo-old/addons/sale/models/product_pricelist_item.py`,
`odoo-old/addons/product/models/product_pricelist.py`,
`odoo-old/addons/sale/tests/test_sale_order.py`, and the tests under
`packages/addon-sale/tests/`.
