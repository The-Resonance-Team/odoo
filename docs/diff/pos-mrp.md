# POS MRP

`pos_mrp` is the link module between Point of Sale and MRP. Its pure behavior
lives in `packages/addon-pos-mrp/lib/` and is exported from
`@odoo/addon-pos-mrp`. The functions take plain values: no recordset, ORM
field, browser service, asset, QWeb view or translation. Odoo references are to
the pinned `odoo-old` 20.0 checkout at commit `67611077d3ee`
(`addons/pos_mrp/` unless stated otherwise).

"Verified" means the listed unit tests assert the behavior derived from the
cited source; it is not a differential claim against a running Odoo.

## Seams

- **`addon-mrp`** (`packages/addon-mrp`): `mrp.bom.explode` is `explodeBom`,
  and BoMs/BoM lines are the `BomRef`/`BomLineRef` plain values. BoM selection
  (`_bom_find`) is a caller input, as in [mrp-explosion.md](mrp-explosion.md).
- **`addon-uom`** (`packages/addon-uom`): `uom.uom._compute_price` is
  `computePrice`; UoMs are `UnitOfMeasure` values. Its own ledger is
  [currency-uom.md](currency-uom.md).
- **`pos_stock` / `point_of_sale`** are not ported as packages. The pure
  `super()` arithmetic of the overridden methods is transcribed into the port
  and marked below; the rest is a Gap.

## Method mapping

### `pos.order.line`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_stock_moves_to_consider` | `models/pos_order_line.py:9-18` | `selectStockMovesToConsider` (`lib/pos-order-line.ts`), with `selectKitBomLineIds` and `selectKitComponentProductIds` | **Ported, verified** for the no-phantom-BoM fallback, the phantom explosion, the variant BoM-line subset filter, the component-list fallback and the move filter. Gaps: `_bom_find`, `product.bom_ids` and the stock move recordset are caller inputs, and the lines per exploded BoM arrive as a map. Evidence: `tests/pos-order-line.test.ts`, 12 tests (Odoo cases: `test_pos_mrp_flow.py:11,112,134,161`). |
| `super()._get_stock_moves_to_consider` | `addons/pos_stock/models/pos_order_line.py:156-158` | fallback branch of `selectStockMovesToConsider` | **Ported** as the pure product filter (`stock_moves.filtered(product_id == product.id)`). The `pos_stock` package itself is not ported. Evidence: `tests/pos-order-line.test.ts`, 1 test. |

### `pos.order`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_pos_anglo_saxon_price_unit` | `models/pos_order.py:10-21` | `computeKitAngloSaxonPriceUnit` and `computeQtyPerKit` (`lib/pos-order.ts`) | **Ported, verified** for the no-BoM delegation (return `null`), component price conversion from the product UoM to the BoM line UoM, the BoM batch size, the `quantity or 1` divisor, summing components and skipped lines. Gaps: `_bom_find`, the `super()` component price unit (a resolver) and the product UoMs are caller inputs. Evidence: `tests/pos-order.test.ts`, 10 tests (Odoo cases: `test_pos_mrp_flow.py:69,378,409`). |
| `super()._get_pos_anglo_saxon_price_unit` | `addons/pos_stock/models/pos_order.py:52-61` | none | **Gap**: the fallback (valued real-time move price unit, else standard/average price, else FIFO value over quantity) belongs to `pos_stock` and is not ported; `computeKitAngloSaxonPriceUnit` returns `null` so the caller keeps it. |

### `stock.move`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_lot_line_qty` | `models/stock_picking.py:7-11` | `computeLotLineQty` (`lib/stock-move.ts`) | **Ported, verified**: a move with a BoM line moves its own demand; otherwise the `pos_stock` base applies. `lines_data` is unused by both implementations. Evidence: `tests/stock-move.test.ts`, 6 tests (Odoo cases: `test_pos_mrp_flow.py:449,519`). |
| `super()._get_lot_line_qty` | `addons/pos_stock/models/stock_move.py:158-159` | base branch of `computeLotLineQty` | **Ported** as the pure decision: one unit for a serial number, else the absolute line quantity. The `pos_stock` package itself is not ported. Evidence: `tests/stock-move.test.ts`, 3 tests. |

### Resolved elsewhere

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `mrp.bom._bom_find` | `addons/mrp/models/mrp_bom.py:402-453` | `phantomBom` / `phantomBomsByProduct` inputs | **Gap**: an ORM search. The caller resolves the phantom BoM with Odoo's `bom_type='phantom'` filter, company (from the stock moves or picking move lines), picking type, active filter, service exclusion and `sequence, product_id, id` ordering. |
| `mrp.bom.explode` | `addons/mrp/models/mrp_bom.py:455-510` | `explodeBom` in `@odoo/addon-mrp` | **Ported** in the MRP explosion slice; see [mrp-explosion.md](mrp-explosion.md). |
| `uom.uom._compute_price` | `addons/uom/models/uom_uom.py` | `computePrice` in `@odoo/addon-uom` | **Ported** in the UoM slice; see [currency-uom.md](currency-uom.md). |

### Not behavior

| Odoo 20 element | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| Model inheritance (`_inherit` of `pos.order`, `pos.order.line`, `stock.move`) | `models/*.py` | none | **Out of scope**: ORM model registration; only the pure method bodies are ported. |
| Module metadata (depends, assets, auto-install) | `__manifest__.py` | `package.json` / dependency tier | **Out of scope**: the addon dependency is represented by the package dependency and `.dependency-cruiser.cjs` tier. |
| Access rules | `security/ir.access.csv` | none | **Out of scope**: authorization layer. |
| Translations | `i18n/*.po` | none | **Out of scope**: no labels are ported. |
| Frontend tour | `static/tests/tours/pos_mrp_tour.js:1-31` | none | **Out of scope**: browser tour, assets and UI steps. |

## Odoo test mapping

| Odoo 20 test (`tests/test_pos_mrp_flow.py` unless stated) | What it asserts | Rewrite coverage |
| --- | --- | --- |
| `test_bom_kit_order_total_cost` (`:11`) | kit total cost 20 | **Partial**: the component move selection and the 10 + 10 sum are asserted; the `total_cost` valuation write is a Gap. |
| `test_bom_kit_with_kit_invoice_valuation` (`:24`) | invoice valuation lines for kits | **Gap**: `account.move` creation and valuation. |
| `test_bom_kit_different_uom_invoice_valuation` (`:69`) | expense debit 6000, valuation credit 6000 | **Partial**: the price unit 3000 per kit is asserted (times quantity 2 on the invoice); the accounting lines are a Gap. |
| `test_bom_kit_order_total_cost_with_shared_component` (`:112`) | kit costs 10 and 20 | **Partial**: the shared component selection per kit is asserted; valuation is a Gap. |
| `test_bom_nested_kit_order_total_cost_with_shared_component` (`:134`) | nested kit costs 50 and 30 | **Partial**: the nested component selection is asserted; valuation is a Gap. |
| `test_bom_variant_exclusive_bom_lines` (`:161`) | variant-specific BoM lines give costs 20 and 10 | **Partial**: `selectKitBomLineIds` is asserted for the S and L variants; the cost computation is a Gap. |
| `test_never_variant_bom_product_picking` (`:250`) | four move lines for `no_variant` kits | **Gap**: picking creation and `no_variant` matching in the stock/MRP ORM. |
| `test_bom_kit_different_uom_invoice_valuation_2` (`:378`) | kit total cost 12000 | **Partial**: the price unit 12000 is asserted; valuation is a Gap. |
| `test_bom_kit_different_uom_invoice_valuation_no_invoice` (`:409`) | expense debit 1000, interim credit 1000 | **Partial**: the price unit 1000 is asserted; the accounting lines are a Gap. |
| `test_pos_picking_kit_qty` (`:449`) | picking move quantities 2 and 0.5 | **Partial**: `computeLotLineQty` is asserted for both moves; picking creation is a Gap. |
| `test_kit_with_lot_tracked_component_multiple_orders` (`:519`) | closing a session with several kit/lot lines does not raise a singleton error | **Partial**: the BoM-line branch ignores the line quantity; the session close is a Gap. |
| `test_bom_kit_variant_specific_bom_with_lot_component` (`:644`) | a picking is created | **Gap**: picking creation. |
| `test_bom_kit_template_level_bom_with_lot_component` (`:714`) | a picking is created | **Gap**: picking creation. |
| `TestUi.test_ship_later_kit_and_mto_manufactured_product` (`tests/test_frontend.py:51`) | ship-later tour and picking moves | **Gap**: browser tour, UI and picking/stock rule behavior. |

## Gaps

- The ORM models, fields, computes, defaults and writes of `pos.order`,
  `pos.order.line`, `stock.move` and their stored relations are not ported.
- Picking creation from PoS orders, stock rules/procurement, manufacturing
  orders, lot handling and session closing are not ported.
- `account.move` valuation lines, invoice creation and margin/total cost
  writes are not ported.
- The `pos_stock` `super()` of `_get_pos_anglo_saxon_price_unit` and the
  `point_of_sale` frontend (assets, tours, services, views) are not ported.
- `_bom_find` selection, `_skip_bom_line` variant matching and
  `never_attribute_values` remain caller inputs, as recorded in
  [mrp-explosion.md](mrp-explosion.md).
- No differential run against a live Odoo is included; the tests assert the
  values derived from the source and its tests.

## Intentional differences

- Identity is a bigint id and empty relations are `null`, not Python `False`.
- `computeKitAngloSaxonPriceUnit` returns `null` instead of calling
  `super()`; the caller decides the fallback.
- Python `ZeroDivisionError` paths (a zero BoM batch size) throw an explicit
  JavaScript `Error`.
- The component price unit is a resolver callback and the product UoMs are a
  map, so no recordset enters the pure function.
- `selectStockMovesToConsider` receives the lines of each exploded BoM as a
  map keyed by BoM id, where Odoo reads them from the `boms_done` recordsets.
