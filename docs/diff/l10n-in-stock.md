# India stock (GST) localization

## Scope

Odoo 20 `l10n_in_stock` (Indian - Stock Report (GST)) is a small bridge between
the Indian GST localization and the stock modules. It extends `stock.move`
with the price unit and tax selection the Indian GST documents read, forces
commercial invoice generation on `stock.picking`, and leaves three picking
hooks for the purchase and sale stock overrides. It depends on `l10n_in`,
`stock` and `stock_account`, and auto-installs.

This slice ports the pure behavior into `packages/addon-l10n-in-stock`: one
root entry point, `packages/addon-l10n-in-stock/index.ts`, with `lib/`
private. Tests import only that root file. The manifest dependencies are
represented in the addon tier order of `.dependency-cruiser.cjs`: the package
sits in tier 5, above `addon-stock` (tier 3) and `addon-stock-account`
(tier 4). The only addon it imports is `@odoo/addon-uom` (tier 1), for the UoM
price conversion.

Out of scope: ORM recordsets, `ensure_one`, company-dependent storage,
compute/store wiring, the base `stock` methods, the QWeb report view, demo
data loading, i18n and the manifest.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_in_stock/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure decision is in `addon-l10n-in-stock` and unit-tested;
it does not mean the ORM wiring is ported.

## Method mapping

### `stock.move` (`models/stock_move.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_l10n_in_get_product_price_unit` | `9-13` | `computeL10nInPriceUnit` | **Ported**: converts `product_id.with_company(company_id).standard_price` from `product_id.uom_id` to `self.uom_id` with `uom_uom._compute_price` (:11-13), which is unrounded `price * to.factor / self.factor` (`uom/models/uom_uom.py:192-199`). The company-scoped standard price is an input because company-dependent storage is ORM state; `ensure_one` (:10) is not modelled. Evidence: `tests/stock-move.test.ts`, 5 tests. |
| `_l10n_in_get_product_tax` | `15-23` | `l10nInProductTaxDetails` | **Ported**: returns `{is_from_order: False, taxes}` (:17-22). An incoming move takes `supplier_taxes_id`, any other move takes `taxes_id`; because Python `and`/`or` return operands, an incoming move with an empty supplier recordset still falls back to `taxes_id` (:20-21). `ensure_one` (:16) is not modelled. Evidence: `tests/stock-move.test.ts`, 6 tests. |

### `stock.picking` (`models/stock_picking.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_should_generate_commercial_invoice` | `10-12` | `shouldGenerateCommercialInvoice` | **Ported**: the override calls `super()` for its side effects and always returns True (:11-12), so the pure decision is constant and the discarded super result is not an input. Evidence: `tests/stock-picking.test.ts`, 1 test. |
| `_get_l10n_in_dropship_dest_partner` | `14-19` | `l10nInDropshipDestPartner` | **Ported**: the base hook is a `pass` returning None (:19); `l10n_in_purchase_stock` overrides it. Evidence: `tests/stock-picking.test.ts`, 1 test. |
| `_l10n_in_get_invoice_partner` | `21-26` | `l10nInInvoicePartner` | **Ported**: the base hook is a `pass` returning None (:26); `l10n_in_sale_stock` overrides it. Evidence: `tests/stock-picking.test.ts`, 1 test. |
| `_l10n_in_get_fiscal_position` | `28-33` | `l10nInFiscalPosition` | **Ported**: the base hook is a `pass` returning None (:33); the purchase and sale stock overrides replace it. Evidence: `tests/stock-picking.test.ts`, 1 test. |

### Views, data and i18n (out of scope)

| Artifact | Source | Status |
| --- | --- | --- |
| report template `gst_report_picking_inherit` | `views/report_stockpicking_operations.xml:4-10` | **Out of scope**: it inherits `stock.report_picking` and prints the HSN/SAC code when the move has a product with `l10n_in_hsn_code` and the company's fiscal country is IN. Report views stay in the view layer. |
| demo product HSN code | `data/product_demo.xml:1-7` | **Out of scope**: ORM demo loading sets `stock.product_cable_management_box.l10n_in_hsn_code` to 48196000. |
| demo warehouse | `data/warehouse_demo.xml:1-8` | **Out of scope**: ORM demo loading creates warehouse code `IN` for `base.demo_company_in`. |
| translations | `i18n/` | **Out of scope**: the ported methods carry no translatable model text. |

## Verified versus unknown

**Verified** by `packages/addon-l10n-in-stock/tests/` (15 tests): the UoM price
conversion in both directions, same-unit identity, a fractional factor, a zero
standard price; the incoming supplier-tax selection, the empty-recordset
fallback to customer taxes, outgoing/internal/unset codes, recordset identity
and the constant `is_from_order: False`; the constant commercial-invoice
decision and the three None hooks.

Unknown or not implemented:

- ORM fields, recordsets, `ensure_one`, company-dependent `standard_price`
  resolution, model inheritance, compute/store wiring and the `auto_install`
  manifest flag.
- Consumers in `l10n_in_ewaybill_stock`, `l10n_in_purchase_stock` and
  `l10n_in_sale_stock` are other packages' scope; this package supplies the
  base values they override.
- The QWeb report, demo data and translations listed above.
- Odoo ships no tests for this addon in the pinned checkout, so the expected
  values are the Odoo formulas applied to the source fields, not transcribed
  test vectors.

Evidence: `odoo-old/addons/l10n_in_stock/`,
`odoo-old/addons/uom/models/uom_uom.py:192-199`, and the tests under
`packages/addon-l10n-in-stock/tests/`.
