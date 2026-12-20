# Website sale MRP

## Scope

Odoo 20 `website_sale_mrp` is the "Kit Availability" bridge between eCommerce
and manufacturing kits. Its only Python model code is
`sale.order._get_unavailable_quantity_from_kits`
(`website_sale_mrp/models/sale_order.py:11-60`): it adjusts a product's website
availability for the components already consumed by kit lines in the cart. It
calls `sale.order.line._get_bom_component_qty`
(`sale_mrp/models/sale_order_line.py:77-98`) to aggregate a kit's exploded
components, and reads `mrp.bom.explode` and `uom.uom` conversions that are
already ported in `@odoo/addon-mrp` and `@odoo/addon-uom`.

This slice adds `packages/addon-website-sale-mrp`, a deep module with one root
entry point (`index.ts`) and a private `lib/`. It exports
`getUnavailableQuantityFromKits` and `getBomComponentQty`. Odoo references are
to the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`.

## Method mapping

### `website_sale_mrp`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `sale.order._get_unavailable_quantity_from_kits` | `models/sale_order.py:11-60` | `getUnavailableQuantityFromKits` (`kit-availability.ts`) | **Ported**: the kit explosion, storable/zero-qty filtering, per-component ordered and per-kit quantities, the other-kit consumption loop, the same-product skip and the kit free-quantity recomputation with Python floor division. The ORM reads are inputs (see below). |
| `WebsiteSaleMrpVariantController.get_combination_info_website` | `controllers/variant.py:10-26` | none | **Out of scope**: an HTTP controller. Its gating (cart, product id, storable, not out-of-stock allowed) and the `unavailable_kit_qty` key are caller/frontend concerns. |
| `ProductPage._getUnavailableQty` patch | `static/src/interactions/product_page.js:8-16` | none | **Out of scope**: frontend JS interaction. |
| assets, tours, i18n, manifest | `__manifest__.py`, `static/`, `i18n/` | none | **Out of scope**: no business behavior. |

### Dependencies read by the ported method

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `sale.order.line._get_bom_component_qty` | `sale_mrp/models/sale_order_line.py:77-98` | `getBomComponentQty` (`bom-component-qty.ts`) | **Ported**: the HALF-UP conversion of one unit to the BoM UoM, the explosion and the per-component aggregation with UoM conversion. Not yet ported elsewhere, so this package carries it. |
| `mrp.bom.explode` | `mrp/models/mrp_bom.py:455-510` | `explodeBom` in `@odoo/addon-mrp` | **Ported** in [mrp-explosion.md](mrp-explosion.md). |
| `mrp.bom._bom_find` | `mrp/models/mrp_bom.py:402-453` | `kitBom`, `phantomBomsByProduct` inputs | **Gap**: ORM search. The caller supplies the phantom BoM per product, with Odoo's company, picking-type, active and sequence ordering rules (see [mrp-explosion.md](mrp-explosion.md)). |
| `product.product._compute_is_kits` | `mrp/models/product.py:142-158` | `isKit` inputs | **Gap**: ORM search over phantom BoMs by product or template and company. |
| `product.product._compute_quantities_dict` (kit `free_qty`) | `mrp/models/product.py:239-330` | `freeQty` and `freeQtyByProduct` inputs | **Gap**: the stock quantity aggregate, with the kit override that divides component free quantities by the quantity per kit. It belongs to the product/stock quantities slice, not this addon. |
| `uom.uom._compute_quantity` | `uom/models/uom_uom.py:114-132` | `computeQuantity` in `@odoo/addon-uom` | **Ported** in [currency-uom.md](currency-uom.md). |
| `uom.uom.is_zero` | `uom/models/uom_uom.py:129-132` | `isZeroProductUnit` in `@odoo/addon-uom` | **Ported** in [currency-uom.md](currency-uom.md). |

## Behavior notes

- One kit unit is exploded for the product itself (`explode(product, 1.0)`),
  while `_get_bom_component_qty` first converts one line unit to the BoM UoM
  with HALF-UP rounding and explodes that quantity.
- Only storable components with a quantity non-zero at the Product Unit
  precision are tracked; optional zero-quantity components never divide.
- `qty_per_kit` converts `(line qty / original qty) / bom.product_qty` from the
  BoM line UoM to the component UoM without rounding.
- Another kit line contributes `component qty * line.product_uom_qty /
  line_kit_bom.product_qty`; a line for the product itself is skipped.
- For a kit product the maximum buildable quantity is
  `min(product.free_qty, floor((component.free_qty - unavailable) / qty_per_kit))`
  over tracked components, and the product's own free quantity has the last
  word as the initial maximum.

## Differences from Odoo

- **Plain values.** Recordsets become ids and `ReadonlyMap`s; the recordset-keyed
  component dict becomes a `Map` keyed by product id. `ensure_one`, `sudo` and
  access rules have no equivalent because there is no database.
- **Zero divisor.** Python raises `ZeroDivisionError`; the port throws
  `float division by zero: quantity per kit is zero`. This mirrors the
  `@odoo/addon-uom` style for zero factors.
- **Floor division.** `Math.floor(a / b)` reproduces Python's float `//`
  (rounding toward negative infinity) for ordinary magnitudes; a last-bit
  floating-point difference from Python's corrected implementation is possible
  but not covered by tests.
- **Cycle guard.** `explodeBom` rejects a phantom cycle on one branch, which
  Odoo prevents at BoM write time instead (see [mrp-explosion.md](mrp-explosion.md)).

## Verified versus unknown

**Verified** by `packages/addon-website-sale-mrp/tests` (21 tests): flat and
nested explosions, repeated components in different UoMs, HALF-UP BoM
conversion, UP line rounding, zero-quantity components and skipped lines
(`getBomComponentQty`); a component in the cart reducing a kit, a kit line not
influencing itself, another kit consuming a kit's components, kit-to-component
consumption with batch sizes, non-storable and optional components, Python
floor division on a negative ratio, UoM conversion in `qty_per_kit`, a product
that is not a kit, a kit with no tracked components, a null BoM and nested
phantom tracking (`getUnavailableQuantityFromKits`). Values are hand-computed
from the Odoo source and the tour setup
(`tests/test_website_sale_product_availability.py`); no differential run against
a live Odoo is included.

**Unknown**: real `_bom_find` selection, `is_kits`/`free_qty`/`is_storable`
computes, UoM factors and rounding precision rows, the controller gating and
frontend availability display, access rights, and the ORM compute/depends/store
wiring.
