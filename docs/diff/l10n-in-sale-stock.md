# India sale and stock bridge

## Scope

Odoo 20 `l10n_in_sale_stock` (India Sales and Warehouse Management) extends
three models so a sale order supplies the values the Indian GST documents
need: the warehouse address on an invoice, the price unit and taxes of a stock
move, and the invoice partner and fiscal position of a picking. This slice
ports the pure behavior into `packages/addon-l10n-in-sale-stock`: one root
entry point, `packages/addon-l10n-in-sale-stock/index.ts`, with `lib/`
private. Tests import only that root file.

The addon has no views, no report and no data records (only `i18n/`), so its
whole behavior is the five method overrides plus the tax flattening they read.
The manifest's `depends` (`l10n_in_sale`, `l10n_in_stock`, `sale_stock`) is
represented in the addon tier order of `.dependency-cruiser.cjs`: the package
sits in tier 6, above `addon-sale-stock` and `addon-stock`; it imports only
`@odoo/addon-uom` (UoM price conversion) and `@odoo/pkg-currency` (unrounded
currency conversion).

Out of scope: ORM recordsets, `ensure_one`, the `mapped` traversal itself,
compute/store wiring, the base implementations of the overridden methods, the
e-waybill consumers of these values, i18n, the manifest and the database
fixtures of the Odoo test class.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_in_sale_stock/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure decision is in `addon-l10n-in-sale-stock` and
unit-tested; it does not mean the ORM wiring is ported.

## Method mapping

### `account.move` (`models/account_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_in_get_warehouse_address` | `10-16` | `l10nInWarehouseAddress` | **Ported**: keep the base address unless `invoice_line_ids.sale_line_ids.order_id.warehouse_id.partner_id` maps to exactly one partner (:12-15). Each invoice line may carry several sale lines (many2many); the mapped recordset is deduplicated by id, and lines without a sale line add nothing. The base implementation (`l10n_in/models/account_invoice.py:459-463`) returns False and is the caller's `baseAddress`. Evidence: `tests/account-move.test.ts`, 8 tests. |

### `stock.move` (`models/stock_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_in_get_product_price_unit` | `9-26` | `computeL10nInPriceUnit` | **Ported**: with a sale line and a non-zero `product_uom_qty`, the line price is `price_total` when any flattened tax is price-included, else `price_subtotal` (:14-17); it is divided by the quantity, converted from the line UoM to the move UoM (:19), then converted from the line currency to the line company's currency at the move date without rounding (:18-24). A zero quantity returns 0.00 (:25) and no sale line keeps the base value (:26). The UoM conversion is `@odoo/addon-uom` `computePrice`, the currency conversion `@odoo/pkg-currency` `convertUnrounded`. Odoo case: `test_ewaybill_stock_price_include` (`l10n_in_ewaybill_stock/tests/test_ewaybill_stock.py`): 5 units at 300 with an 18% price-included tax give `price_total` 1500 and a price unit of 300; the downstream `compute_all` split (taxable 1271.19, IGST 228.81) is `pkg-tax` scope. Evidence: `tests/stock-move.test.ts`, 10 tests. |
| `_l10n_in_get_product_tax` | `28-35` | `l10nInProductTaxes` | **Ported**: a sale line returns its `tax_ids` with `is_from_order: True` (:30-34), even when the line has no tax; otherwise the base result (`l10n_in_stock/models/stock_move.py:15-23`) is kept. The base branch itself is not ported here. Evidence: `tests/stock-move.test.ts`, 3 tests. |

Supporting base behavior read at `stock_move.py:15`:

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `account.tax.flatten_taxes_hierarchy` | `account/models/account_tax.py:4863-4864` on `_flatten_taxes_and_sort_them` `877-903` | `flattenTaxesHierarchy`, `hasPriceIncludedTax` | **Ported**: sort by (sequence, id), replace a group by its sorted children (one level), keep the rest, and dedupe by id at first position like a recordset union. `hasPriceIncludedTax` is the `any(tax.price_include ...)` guard; a group's own flag is read only when a nested group survives flattening. Evidence: `tests/taxes.test.ts`, 10 tests. |

### `stock.picking` (`models/stock_picking.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_in_get_invoice_partner` | `9-13` | `l10nInInvoicePartner` | **Ported**: a sale order returns its `partner_invoice_id` (possibly empty), otherwise False (null). The base hook (`l10n_in_stock/models/stock_picking.py:21-26`) is a `pass` returning None. Evidence: `tests/stock-picking.test.ts`, 3 tests. |
| `_l10n_in_get_fiscal_position` | `15-19` | `l10nInFiscalPosition` | **Ported**: a sale order returns its `fiscal_position_id`, even when empty; otherwise the base hook result is kept (`l10n_in_stock/models/stock_picking.py:28-33`). Evidence: `tests/stock-picking.test.ts`, 3 tests. |

## Verified versus unknown

**Verified** by `packages/addon-l10n-in-sale-stock/tests/` (37 tests): the
warehouse-address mapping with its many2many sale lines, dedup and
single-partner rule; the price-unit selection (`price_total` for a plain,
grouped or nested-group price-included tax, `price_subtotal` otherwise, a
group's own flag ignored), the quantity division, both UoM directions, the
currency conversion and rate selection at the move date, the unrounded result,
the zero-quantity and no-sale-line branches; the tax branch flag; the tax
flatten order/dedup/group expansion and the price-include guard; and the
invoice-partner and fiscal-position overrides with their empty-order cases.

Unknown or not implemented:

- ORM fields, recordsets, `ensure_one`, the `mapped` traversal, compute/store
  wiring and multi-record iteration: the pure functions decide one case at a
  time and the caller supplies the field values.
- The base implementations of the overridden methods
  (`l10n_in_stock` price unit and tax selection, the `account.move` and
  `stock.picking` hooks) are inputs here, not ported.
- Consumers in `l10n_in_ewaybill` / `l10n_in_ewaybill_stock` (dispatch
  details, tax details, fiscal-position fallback) are other packages' scope.
  This addon contains no HSN helper or tax-details code of its own.
- Translation of the manifest text and the ORM fixtures of the e-waybill test
  class.

Evidence: `odoo-old/addons/l10n_in_sale_stock/`,
`odoo-old/addons/l10n_in_stock/models/`,
`odoo-old/addons/l10n_in/models/account_invoice.py`,
`odoo-old/addons/account/models/account_tax.py`,
`odoo-old/addons/l10n_in_ewaybill_stock/tests/test_ewaybill_stock.py`, and the
tests under `packages/addon-l10n-in-sale-stock/tests/`.
