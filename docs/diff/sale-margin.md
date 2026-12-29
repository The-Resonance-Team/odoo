# sale_margin

Pure `sale_margin` behavior lives in `packages/addon-sale-margin/lib/` and is
exported from `@odoo/addon-sale-margin`. The ORM fields, views, report, demo
data, assets and translations are not ported. Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`; paths are under
`addons/sale_margin/` unless stated otherwise.

"Ported, verified" means the unit tests assert the behavior derived from the
cited source; it is not a differential claim against a running Odoo.

## Scope

`models/sale_order_line.py` (170 lines), `models/sale_order_template_line.py`
(20), `models/sale_order.py` (49) and
`static/src/js/labeled_field_short_labels.js` (13). `tests/test_sale_margin.py`
(352 lines) supplies the expectations. `views/`, `report/`, `data/`,
`i18n/` and the asset registration are out of scope.

## Seams

- **`pkg-tax`**: `_set_price_incl_taxes` crosses the tax seam as a pkg-tax
  `BaseLineInput`; `computeBaseLinesTaxDetails` is Odoo's
  `_add_tax_details_in_base_line` plus `_round_base_lines_tax_details`, and
  `pythonSum` is CPython 3.12's compensated `sum()`.
- **`addon-uom`**: `_compute_price` is `computePrice`; `float_round` and
  `float_compare` are its re-exports of `pkg-currency/float-round`.
- **`pkg-currency`**: `res.currency.compare_amounts` is `compareCurrencyAmounts`.
- **Caller adapters**: `_is_product_line` (`sale_order_line.py:2251-2262`),
  `_convert_to_sol_currency` (`:2224-2246`) and
  `_prepare_base_line_for_taxes_computation` (`:1063-1095`) are sale
  methods, not addon-sale entry points, so they arrive as plain inputs or
  callbacks.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `MARGIN_PERCENT_PRECISION` | `sale_order_line.py:7` | `MARGIN_PERCENT_PRECISION` | **Ported, verified**: 4. Evidence: `tests/sale-order-line.test.ts`. |
| line fields `margin`, `margin_percent`, `purchase_price` | `sale_order_line.py:13-41` | `SALE_ORDER_LINE_MARGIN_FIELDS` | **Gap** (storage): the Float fields, `depends`, `store`, `readonly=False`, `precompute`, `copy=False`, `groups` and `min_display_digits` stay in the ORM. Only the field list is exported. Evidence: `tests/sale-order-line.test.ts`. |
| `_compute_purchase_price` | `sale_order_line.py:43-59` | `computeLinePurchasePrice` | **Ported, verified**: 0 on a non-product line, unchanged (null) on a product line without product, else `computePrice` to the line UoM and the currency callback. Gaps: `_is_product_line` is an input and `_convert_to_sol_currency` a callback. Evidence: `tests/sale-order-line.test.ts` (after `test_sale_margin_order_copy`). |
| `_compute_margin` (line) | `sale_order_line.py:61-65` | `computeLineMargin` | **Ported, verified**: subtotal minus cost times quantity. Evidence: `tests/sale-order-line.test.ts` (after `test_sale_margin`, `test_negative_margin`, `test_margin_no_cost`, `test_margin_considering_product_qty`). |
| `_compute_margin_percent` | `sale_order_line.py:67-75` | `computeLineMarginPercent` | **Ported, verified**: 4-digit `float_round` of margin over subtotal, null on a zero subtotal. Evidence: `tests/sale-order-line.test.ts` (after `test_margin_percent_rounding_keeps_price`: 2700 / 77200 is 0.035). |
| `_onchange_margin` | `sale_order_line.py:77-92` | `planMarginOnchange` | **Ported, verified**: the no-quantity and unchanged-margin guards, the 100%-discount error and the tax-excluded price. The write is the caller's. Evidence: `tests/onchange.test.ts` (after `test_margin_onchanges_no_tax`, `_tax_excl`, `_tax_incl`, `_tax_incl_excl`, `_document_tax_mode`). |
| `_onchange_margin_percent` | `sale_order_line.py:94-109` | `planMarginPercentOnchange` | **Ported, verified**: the zero-subtotal and unchanged-percentage guards, the 100%-with-cost error, the no-op at 100% without cost and the price. Evidence: `tests/onchange.test.ts` (same Odoo tests plus `test_margin_percent_rounding_keeps_price`). |
| `_get_subtotal` | `sale_order_line.py:111-121` | `computeMarginSubtotal` | **Ported, verified**: `price_unit * qty_delivered` for a delivery line, else `price_subtotal`. Evidence: `tests/sale-order-line.test.ts`. |
| `_get_product_qty` | `sale_order_line.py:123-133` | `computeMarginProductQty` | **Ported, verified**: `qty_delivered` for a delivery line, else `product_uom_qty`. Evidence: `tests/sale-order-line.test.ts`. |
| `_get_discount` | `sale_order_line.py:135-142` | `computeMarginDiscount` | **Ported, verified**: `1 - discount / 100`. Evidence: `tests/sale-order-line.test.ts`. |
| `_set_price_incl_taxes` | `sale_order_line.py:144-163` | `computePriceInclTaxes` | **Ported, verified** for the assigned value: the raw excluded total plus the raw amount of every tax whose `original_price_include` is true (`pythonSum`). Gap: the base line preparation is the caller's adapter. Evidence: the tax-included sequences of `tests/onchange.test.ts`. |
| `_prepare_template_line_values` | `sale_order_line.py:165-170` | `withTemplateLinePurchasePrice` | **Ported, verified**: a productless line keeps its purchase price. Evidence: `tests/sale-order-line.test.ts`. |
| template line `purchase_price` field | `sale_order_template_line.py:9-11` | `SALE_ORDER_TEMPLATE_LINE_MARGIN_FIELDS` | **Gap** (storage): the Float field and `copy=False` stay in the ORM; the field list is exported. Evidence: `tests/sale-order-template-line.test.ts`. |
| `_prepare_order_line_values` | `sale_order_template_line.py:13-18` | `prepareTemplateOrderLineValues` | **Ported, verified**: only a productless line forwards `purchase_price`, converted to the order currency. Gap: the conversion is the caller's (`pkg-currency`). Evidence: `tests/sale-order-template-line.test.ts`. |
| order fields `margin`, `margin_percent` | `sale_order.py:9-12` | `SALE_ORDER_MARGIN_FIELDS` | **Gap** (storage): Monetary/Float, `store`, `groups` and `aggregator="avg"` stay in the ORM; the field list is exported. Evidence: `tests/sale-order.test.ts`. |
| `_compute_margin` (order) | `sale_order.py:14-31` | `computeOrderMargin` | **Ported, verified** for the in-memory branch (`:16-19`): the compensated sum of the line margins and `amount_untaxed and margin / amount_untaxed`. **Gap**: the `read_group` batch branch (`:20-31`) is SQL/storage. Evidence: `tests/sale-order.test.ts` (after `test_sale_margin`, `test_negative_margin`, `test_margin_no_cost`, `test_margin_considering_product_qty`). |
| `_compute_extra_total_fields` | `sale_order.py:33-48` | `appendMarginExtraTotalField`, `marginTotalFieldLabel`, `formatPythonFixed0` | **Ported, verified**: a non-zero margin appends its line to every "basic" group, labelled with Python's `%.0f` (half to even). Gaps: `extra_total_fields` storage and the translation. Evidence: `tests/sale-order.test.ts`. |
| JS `getShortLabels` | `labeled_field_short_labels.js:5-13` | `marginShortLabels` | **Ported, verified**: the `margin`/`margin_percent` entries. Gap: the `patch` of the browser service and the `_t` translation. Evidence: `tests/short-labels.test.ts`. |

## Gaps

- The ORM field declarations and their wiring (depends, store, precompute,
  groups, copy, aggregator, display digits) are storage, not pure behavior.
- `_is_product_line` is not an `addon-sale` entry point; the caller decides it.
- `_convert_to_sol_currency` is not an `addon-sale` entry point; the caller
  passes a converter when the product cost currency differs from the line
  currency.
- `_prepare_base_line_for_taxes_computation` is the caller's adapter, as in
  `docs/diff/sale-order.md`.
- The batch `read_group` branch of the order margin compute is SQL.
- Views, report, demo data, i18n and the asset registration of the addon.

## Unknown

- The Form-based onchange tests are simulated with the pure functions and
  `pkg-tax`; the browser form, its trigger order and the stored-float
  round-trips are not compared with Odoo.
- The stored `margin_percent` is a 4-digit rounded float; the rounding of the
  form's intermediate values follows `float_round` but was not checked against
  a running database.
- `extra_total_fields` is a JSON field whose shape beyond `name` and `lines`
  is the caller's.

## Intentional differences

- The onchanges return a plan (`none`, `error` with the Odoo message, or
  `setPrice`) instead of raising `UserError`.
- Odoo's `None` is `null`, and dates, currencies, companies and taxes are
  plain inputs.
- The total-field label is English and untranslated; the short labels return
  only the entries `sale_margin` adds.
- Exact halves in the `%.0f` label are rounded half to even like C printf;
  `Number#toFixed` would round them away from zero.
