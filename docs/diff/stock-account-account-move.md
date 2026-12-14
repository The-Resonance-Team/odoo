# Stock account move integration

## Scope

Odoo 20 `stock_account` extends `account.move` and `account.move.line` with the
Cost of Goods Sold (COGS) entries of customer invoices and bills, and extends
`stock.move` with the valuation helpers those entries use.

The rewrite's pure behavior lives in `packages/addon-stock-account` with
`lib/` private. It has four entry points: the root `index.ts`, plus
`price-unit.ts`, `product-value.ts` and `stock-lot.ts` (declared in
`package.json` exports); the tests import those entry points. The package
declares and imports `@odoo/addon-account` (move types and selections),
`@odoo/addon-stock` (the `stock.move` state selection) and
`@odoo/addon-uom` (conversions).

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-stock-account` sits in tier 4, above `addon-stock` and
`addon-account` (tier 3).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/stock_account/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-stock-account` and unit-tested; it
does not mean the ORM wiring, views, data or DML around it are ported.
"Storage only" means the field has no behavior of its own.

## Method mapping

### `account.move` (`models/account_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `stock_move_ids`, `closing_datetime`, `product_value_id` | `7-9` | none | **Storage only**: relation and datetime fields. |
| `_get_lines_onchange_currency` | `15-17` | `selectLinesOnchangeCurrency` | **Ported**: every line but a `cogs` line is kept. The currency onchange machinery is the caller's. Odoo case: `tests/test_account_move.py` `test_standard_perpetual_01_mc_01` posts an invoice with two COGS lines. |
| `copy_data` | `19-34` | `filterCopiedCogsLines` | **Ported** for the decision: unless `move_reverse_cancel` is in the context, a create command for a COGS line with a `cogs_origin_id` is dropped; a synthetic COGS line without origin and every non-create command are kept. The copy itself is the caller's. No Odoo test; derived from the source and the docstring. |
| `_post` | `36-48` | `planPostCogs` | **Ported** for the decision: a move posted to cancel another one revalues nothing; otherwise the incoming or dropshipped COGS moves of its lines are revalued after the super post. `super()._post` and `_set_value` are the caller's. Odoo cases: `tests/test_account_move.py` `test_standard_perpetual_01_mc_01`, `test_fifo_perpetual_01_mc_01`, `test_average_perpetual_01_mc_01`. |
| `button_draft` | `50-54` | `planDraftCogs` | **Ported** for the decision: after the super reset the same incoming or dropshipped COGS moves are revalued. The state transition is the caller's. Odoo case: `test_stockvaluationlayer.py` `test_avco_and_credit_note` (reverses and reposts an invoice). |
| `button_cancel` | `56-66` | `planCancelCogs` | **Ported** for the decision: every COGS line is unlinked (normally already gone after `button_draft`, kept for RPC) and the incoming or dropshipped COGS moves are revalued. The unlink and `_set_value` are the caller's. No Odoo test; derived from the source. |
| `_update_standard_price`, `_update_qty_available` | `72-76` | none | **No behavior**: both overrides return immediately; `account` owns the inventory update. |
| `_get_invoiced_lot_values` | `78-79` | none | **No behavior**: returns `[]`. |
| `_extract_extra_invoiced_lot_values` | `81-88` | `extractExtraInvoicedLotValues` | **Ported**: each lot property definition gains the value the lot stores for its name, undefined when unset. `ensure_one` and the dict mutation are the caller's. No Odoo test; derived from the source. |
| `action_show_product_value` | `90-98` | `buildProductValueAction` | **Ported**: the `product.value` form action. `ensure_one`, the translated label and the view rendering are the caller's. No Odoo test; derived from the source. |

### `account.move.line` (`models/account_move_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `stock_move_id` | `7` | none | **Storage only**: many2one. |
| `cogs_move_ids` | `8-12` | none | **Storage only**: many2many, computed below. |
| `_compute_cogs_move_ids` | `14-15` | `computeCogsMoveIds` | **Ported**: the compute always clears the field; the stock moves fill it from the other side. No Odoo test; derived from the source. |
| `_set_cogs` | `17-46` | `planCogsCorrection` | **Ported** for the decision: lines are grouped by `cogs_origin_id`, a group whose origin move is not posted is skipped, and for every `_get_cogs_lines_vals` result the matching COGS line (same move, account and origin) either receives the balance delta in place when the period is open, or is returned as a "move - product" correction. `sudo`, the lock-date read, `_get_cogs_lines_vals`, the write and the `check_move_validity=False` context are the caller's. Odoo cases: `tests/test_account_move.py` `test_cogs_analytic_accounting` (both COGS lines carry the analytic distribution), `test_stockvaluationlayer.py` `test_avco_and_credit_note` (reversed invoice COGS revalued). |
| `_get_cogs_value` | `48-65` | `computeCogsValue` | **Ported**: without a product or with a zero quantity the line price is kept; COGS stock moves use `_get_price_unit(include_consigned=True)`; standard and average cost products use the standard price; FIFO divides `_get_fifo_value(cogsQty)` by the COGS quantity. The result is `abs(price * cogsQty / lineQty)`, with the UoM conversions done by the port. `_get_fifo_value` (`product.py:632`) is the caller's. Odoo cases: `tests/test_account_move.py` `test_cogs_foreign_currency_invoice_no_date` (standard price 100), `test_stockvaluation.py` `test_journal_entry_with_packaging_uom_cogs` (pack of 6). |
| `_get_cogs_qty` | `67-72` | `computeCogsQty` | **Ported**: the line quantity in the product UoM, negated on a customer refund. The UoM conversion is done by the port. Odoo case: `tests/test_account_move.py` `test_cogs_analytic_accounting` uses an `out_refund`. |

### `stock.move` common helpers (`models/stock_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_price_unit` | `401-425` | `computePriceUnit` | **Ported**: moves of several products need the finished product and use its standard price; otherwise the total value is divided by the moved quantity (consumable: `_get_value()` for a consumable and `abs(value)` for a storable), the signed moved quantity (consigned) or the signed valued quantity; a zero denominator gives 0. The UoM conversions and `_get_value()` are the caller's. Odoo cases: `tests/test_stockvaluation.py` `test_fifo_perpetual_1` (`:101` price unit 10) and `test_fifo_edit_done_move1` (`:700` price unit 12), `tests/test_stockvaluationlayer.py:1120` (price unit equals the standard price). |
| `_get_valued_qty` | `661-675` | `computeValuedQty` | **Ported**: a done move trusts its stored `is_in`/`is_out`, a non-done move asks `_is_in()`/`_is_out()`; an out quantity is negated when signed; a dropshipped move values its moved quantity or its lot move lines; anything else values 0. `_get_in_move_lines`/`_get_out_move_lines`, `_is_in`/`_is_out` and the UoM conversion are the caller's. Odoo case: `tests/test_stockvaluation.py` `test_fifo_perpetual_1` (the price unit is value over valued quantity). |
| Rest of `stock_move.py` (`_set_value`, `_get_value`, `_get_value_data`, `_is_in`, `_is_out`, `_is_dropshipped`, the valuation layers and the accounting entries) | `427-959` | none | **Out of scope** for this slice: the valuation engine. |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `module_stock_landed_costs` | `7-8` | `STOCK_LANDED_COSTS_MODULE` | **Declarative only**: the boolean is the install switch of the `stock_landed_costs` module; there is no method to port. |
| `group_lot_on_invoice` | `9-10` | `LOT_ON_INVOICE_IMPLIED_GROUP` | **Declarative only**: the boolean implies `stock_account.group_lot_on_invoice`; the group assignment is the ORM's. |

## Verified and unknown

Verified: every ported function is asserted by unit tests derived from the
cited source and, where one exists, the cited Odoo test case. That is a source
reading, not a differential run against Odoo.

Unknown or caller-supplied:

- The UoM conversions (`_compute_quantity`), the move-line gathers,
  `_is_in`/`_is_out`, the lock-date violations, `_get_fifo_value` and
  `_get_value()` are ORM reads: they are inputs of the pure functions and are
  not reproduced here.
- Floating-point results follow the input order. Odoo sums Python floats over
  a recordset; the port sums JavaScript doubles over the supplied array. The
  same order gives the same IEEE-754 result, but a different order can differ
  in the last bit; exact parity is not claimed.
- `computeCogsValue` keeps Odoo's division by the line quantity in the product
  UoM. A non-zero line quantity that rounds to a zero product-UoM quantity
  throws, mirroring Odoo's `ZeroDivisionError`; the error type differs.
- The COGS lines themselves (`_get_cogs_common_vals`, `_get_cogs_lines_vals`,
  `_create_cogs_lines`) live in `account`, not `stock_account`, and are not
  part of this package.