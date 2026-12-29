# Sale MRP margin

## Scope

Odoo 20 `sale_mrp_margin` (Sale Mrp Margin, "Handle BoM prices to compute
sale margin") is a glue addon at the pinned commit `67611077d3ee`. Its tree is
`__init__.py` (2 lines, license header only), `__manifest__.py` (8 lines,
`depends: ['sale_mrp', 'sale_stock_margin']`), `i18n/` and
`tests/test_sale_mrp_flow.py` (323 lines). It has no `models/`, `views/`,
`data/`, `controllers/` or `static/` directory and defines no Python or
JavaScript method, compute, constraint, default, field list or selection map.
Every behavior its tests assert is inherited from `sale_mrp`,
`sale_stock_margin` and their transitive dependencies (`mrp_account`,
`stock_account`, `sale_margin`).

Following the precedent of `docs/diff/sale-sms.md`, this slice creates
`packages/addon-sale-mrp-margin` with one root entry point, `index.ts`, which
exports nothing, and a test that pins that empty surface. It sits in tier 6 of
`.dependency-cruiser.cjs`, above `addon-mrp` (tier 5) and
`addon-sale-stock` (tier 5), matching the manifest dependencies. No workspace
dependency is declared because the package imports nothing.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sale_mrp_margin/` unless stated otherwise).

"Ported, verified" is used only when a test in this package asserts the listed
behavior; no method of this addon qualifies.

## Method mapping

| Odoo 20 method | Source lines | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `__init__.py` module body | `__init__.py:1-2` | none | **Out of scope**: license header only; no imports, classes or functions. |
| manifest | `__manifest__.py:1-8` | none (tier 6 declaration) | **Out of scope**: name/category/description/author/license metadata and `depends ['sale_mrp', 'sale_stock_margin']`; the dependency order is represented by the tier. |
| translations | `i18n/*.po`, `i18n/sale_mrp_margin.pot` | none | **Out of scope**: i18n. |
| `tests/__init__.py` | `tests/__init__.py:1-3` | none | **Out of scope**: test import. |
| `TestSaleMrpFlow.test_kit_cost_calculation` | `tests/test_sale_mrp_flow.py:16-58` | none | **Gap**: asserts `purchase_price == 60` before and after SO confirmation for nested phantom BoMs (super kit = 2 × component a; component a = 3 × component b; component b = $10), assert at `:55,57`. Those values come from `mrp_account` `_compute_bom_price` / `product.product.button_bom_cost` and `sale_stock_margin` `_compute_purchase_price`; this addon defines no method. |
| `TestSaleMrpFlow.test_kit_cost_calculation_2` | `tests/test_sale_mrp_flow.py:59-142` | none | **Gap**: asserts `purchase_price == 600` (3 × ten-unit kit at $60 per kit), `qty_delivered` 0 → 3 on delivery validation, and invoice line debit/credit 1800, at `:120,122,125,128-129,135-141`. Inherited BoM cost, UoM conversion, kit delivery quantity and COGS valuation; no method of this addon. |
| `TestSaleMrpFlow.test_kit_cost_calculation_3` | `tests/test_sale_mrp_flow.py:143-191` | none | **Gap**: asserts invoice line amounts 1.0 / 0.15 / 1.15 with a BoM line UoM differing from the component's pack-of-ten UoM, at `:183-190`. Inherited UoM cost conversion and `stock_account` valuation; no method of this addon. |
| `TestSaleMrpFlow.test_kit_cost_calculation_multi_qty_bom` | `tests/test_sale_mrp_flow.py:192-229` | none | **Gap**: asserts `purchase_price == 30` for a 12-unit BoM with 12 × $10 + 12 × $20 components (normalization by `bom.product_qty`), at `:228`. Inherited `mrp_account` BoM price computation; no method of this addon. |
| `TestSaleMrpFlow.test_avco_mto_manufacture_delivery_keeps_cost_stable` | `tests/test_sale_mrp_flow.py:230-282` | none | **Gap**: asserts `product_a.standard_price == 7.5` and `purchase_price == 7.5` after MO and delivery validation (manufacturing move $5 excluded, outgoing delivery move $7.5 used), at `:273-275,279-281`. Inherited `stock_account` AVCO and `sale_stock_margin` delivery-move price computation; no method of this addon. |
| `TestSaleMrpFlow.test_fifo_kit_return_and_redelivery_purchase_price` | `tests/test_sale_mrp_flow.py:283-323` | none | **Gap**: asserts `qty_delivered == 1.0` and `purchase_price == 2.0` after two receipt/return/redelivery cycles ($100 then $1 component receipts), at `:323`. Inherited `stock_account` FIFO return deduction and `sale_stock_margin` cost computation; no method of this addon. |

## Related ports in other packages

These helpers implement inherited behavior exercised by the tests above; they
belong to their owning addons and do **not** establish parity for
`sale_mrp_margin` itself:

- `computeBomComponentsPrice` / `computeBomPrice` in
  `@odoo/addon-mrp-account` (port of `mrp_account/models/product.py:63-106`):
  BoM component price with `bom.product_qty` normalization, UoM conversion,
  child BoMs and byproduct shares.
- `explodeBom` in `@odoo/addon-mrp` (port of `mrp/models/mrp_bom.py`):
  phantom/kit BoM explosion.
- `hasValuedMoveIds` and `computeQtyDelivered` in
  `@odoo/addon-sale-stock`: inputs used by `sale_stock_margin`
  `_compute_purchase_price`.
- AVCO/FIFO valuation and return deduction in `@odoo/addon-stock-account`.

## Gaps

- **No implementation exists in this addon**: `sale_mrp_margin` has no
  `models/`, `controllers/` or `static/` files at the pin. There is no
  method, field, selection, default, constraint or JavaScript handler to port,
  so the package exports nothing.
- **`sale_stock_margin` is not ported**: `SaleOrderLine._compute_purchase_price`
  (`odoo-old/addons/sale_stock_margin/models/sale_order_line.py:11-39`) chooses
  between delivery-move prices, `product.standard_price` and super(), converts
  between product, line and cost UoMs/currencies. Its pure decision arithmetic
  is not yet a package in this repo.
- **`sale_mrp` is not ported**: kit quantity and procurement decisions
  (`odoo-old/addons/sale_mrp/models/sale_order_line.py`:
  `_compute_qty_to_deliver`, `_prepare_qty_delivered`, `compute_uom_qty`,
  `_get_bom_component_qty`, `_get_incoming_outgoing_moves_filter`,
  `_get_qty_procurement`), phantom BoM guards
  (`sale_mrp/models/mrp_bom.py:write`, `unlink`, `_ensure_bom_is_free`) and
  the remaining MRP/sale bridges are out of scope for this addon's package.
- **ORM, valuation and flow orchestration**: the six Odoo tests are integration
  tests over `Form`, `sale.order.action_confirm`, `stock.picking.button_validate`,
  `_create_invoices`, `button_bom_cost`/`action_bom_cost`, `_create_return`,
  `freezegun` and stock quant updates; none of that runtime is ported here.
- **Unknown**: whether the pinned `sale_mrp_margin` behavior differs from
  another Odoo version is not checked; only the pinned checkout is evidence.

## Evidence

- `odoo-old/addons/sale_mrp_margin/__init__.py`, `__manifest__.py`,
  `tests/__init__.py`, `tests/test_sale_mrp_flow.py`, `i18n/`
- `docs/diff/sale-sms.md` (precedent for an empty-surface glue addon)
- `packages/addon-sale-mrp-margin/tests/surface.test.ts`
