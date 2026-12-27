# Sale stock product expiry bridge

## Scope

Odoo 20 `sale_stock_product_expiry` links sale stock forecasts to product
expiry: it makes the sale order line quantity forecast use fresh
(non-expired-removal) stock, and it carries a lot expiration date onto
invoiced-lot values. Source (pinned `odoo-old` 20.0 checkout, commit
`67611077d3ee`, `addons/sale_stock_product_expiry/`):

- `__manifest__.py` (depends on `sale_stock`, `product_expiry`,
  `auto_install: True`; web tour/backend assets)
- `models/sale_order_line.py` (7 lines of logic)
- `models/account_move.py` (5 lines of logic)
- `tests/test_perishable_qty_at_date.py` (tour/ORM)
- `tests/test_account_move.py` (ORM)

This slice adds `packages/addon-sale-stock-product-expiry`, a deep module with
one root entry point, `index.ts`, and `lib/` private. It sits in tier 6 of
`.dependency-cruiser.cjs`, above `addon-sale-stock` (tier 5) and
`addon-product-expiry` (tier 4), matching the Odoo dependency edge. Tests
import only the root entry.

Out of scope: the ORM `super()` calls and record reads, the
`use_expiration_date` related field wiring, web assets/tours, i18n, manifest
auto-install wiring, and the product/quant quantity computation that
interprets `fresh_qty_forecast` (owned by `product_expiry`/`stock`; the
expiry quantity decisions themselves are ported in
`@odoo/addon-product-expiry`, but the full ORM gather path is not).

"Ported" means the pure decision is in `addon-sale-stock-product-expiry` and
unit-tested; it does not mean the ORM wiring is ported.

## Method mapping

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `use_expiration_date` related field | `sale_order_line.py:10` | none | **Out of scope**: related stored field (`related='product_id.use_expiration_date'`). The boolean value is an input to the pure decision. |
| `_read_qties` | `sale_order_line.py:12-17` | `computeFreshQtyForecastContext`, `hasExpirationTrackedProduct`, `computeReadQtiesWithExpiry` | **Ported (pure decision)**: super is always called with context `fresh_qty_forecast=True` (`computeFreshQtyForecastContext`); when any mapped line uses an expiration-tracked product, each per-product result record has `free_qty` replaced by the fresh `free_qty` read for that product in the warehouse (no `to_date`), preserving other quantity fields and positional pairing like Odoo's `zip(res, mapped('product_id').read(['free_qty']))`. **Unknown / not ported**: the ORM `super()` call, the `mapped('product_id')` reads, the `warehouse_id`/date context application, and the stock quantity-gather semantics behind `fresh_qty_forecast` (runtime integration). Odoo case: `test_perishable_qty_at_date.test_forecast_widget_perishable_qty_at_date` (ORM/tour, asserts fresh `virtual_available_at_date` 200/100 for perishable lines). Evidence: `tests/sale-order-line.test.ts`. |

### `account.move` (`models/account_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_extract_extra_invoiced_lot_values` | `account_move.py:9-13` | `extractExtraInvoicedLotValues` | **Ported**: adds `lot_expiration_date = lot.expiration_date` to the super() invoiced-lot values. The ORM super() call and lot record access stay in the caller. Odoo case: `test_account_move.test_lot_expiration` asserts `_get_invoiced_lot_values()` includes the lot expiration date. Evidence: `tests/account-move.test.ts`. |

## Verified versus unknown

**Verified** by `packages/addon-sale-stock-product-expiry/tests/` (8 tests):
the `fresh_qty_forecast=True` context value; the expiration-tracked-product
guard; positional `free_qty` replacement while preserving other quantity
fields; no-override when no product uses expiration dates; missing-override
defensive behavior; non-mutation of inputs; and lot expiration-date enrichment
including a null date and non-mutation.

Unknown or not implemented:

- ORM field wiring (`use_expiration_date` related field) and record
  iteration/`mapped` ordering guarantees beyond the positional contract.
- The actual quantity reads and the runtime meaning of
  `fresh_qty_forecast` inside the stock/product quantity gather (the
  `product_expiry` compute hooks are ported separately, but the end-to-end ORM
  forecast path is not verified here).
- Web assets (`web.assets_backend`, `web.assets_tests` tour) and manifest
  `auto_install` wiring.
- The Odoo tour/ORM tests are not reproduced end-to-end; they are cited as
  behavioral evidence for the ported decisions.
