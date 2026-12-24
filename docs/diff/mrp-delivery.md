# Delivery and MRP management

## Scope

Odoo 20 `mrp_delivery` is a bridge addon (`depends: mrp, stock_delivery`,
`auto_install`). Its only model extension is
`stock.move.line._compute_sale_price`
(`addons/mrp_delivery/models/stock_move_line.py:11-34`), which handles the
move lines of kit (phantom BoM) moves and delegates every other line to
`stock_delivery`'s base compute. The addon has no views, data, assets or
controllers, and no JavaScript; `i18n` and the manifest are out of scope.

`packages/addon-mrp-delivery` is a deep module: one root entry point,
`packages/addon-mrp-delivery/index.ts`, and a private `lib/`. It ports the
kit-specific pure behavior as `computeKitSalePrices`. It reuses
`explodeBom` from `@odoo/addon-mrp` ([mrp-explosion.md](mrp-explosion.md)),
`computeQuantity` from `@odoo/addon-uom` ([currency-uom.md](currency-uom.md))
and `roundCurrency`/`isCurrencyZero` from `@odoo/pkg-currency`. Odoo
references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

## Method mapping

### `stock.move.line` (`stock_move_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_compute_sale_price` (mrp_delivery override) | `11-34` | `computeKitSalePrices` (`lib/stock-move-line.ts`) | **Ported, verified** for the kit branch: kit line selection, exploded list price, proportional repartition, zero-price fallback and rounding-residue correction. Verified by `packages/addon-mrp-delivery/tests/kit-repartition.test.ts` and `tests/kit-fallbacks.test.ts` against both Odoo cases (see below). |
| `kit_lines = self.filtered(...bom_line_id.bom_id.type == 'phantom')` | `12` | `KitSalePricePlan.salePrices` / `otherMoveLineIds` | **Ported, verified** for a null BoM line, a normal BoM and a phantom BoM. |
| `sale_line_exploded_list_price[sol]` (BoM find + explode + component UoM conversion + list price sum) | `13-17` | `explodedListPrice` inside `computeKitSalePrices` | **Ported, verified** for a kit with mixed component UoMs (m/cm/dozen), nested kits, and a missing phantom BoM. |
| `sale_line_price_deviation` repartition | `18-28` | `salePrices`/`deviation` inside `computeKitSalePrices` | **Ported, verified** for proportional shares and the zero-exploded fallback. |
| Rounding-residue correction | `29-33` | residue loop inside `computeKitSalePrices` | **Ported, verified** with six equal lines whose `-0.02` residue moves to the first line. |
| `super(StockMoveLine, self - kit_lines)._compute_sale_price()` | `34` | `KitSalePricePlan.otherMoveLineIds` | **Ported** as the partition only; the base `stock_delivery` compute is a **Gap** (below). Verified that non-kit lines are returned and get no `sale_price` entry. |

### Dependencies read by the override

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `mrp.bom._bom_find` | `mrp_bom.py:423-453` | `phantomBomsByProduct` input | **Gap**: ORM search (active, company, picking type, `bom_type='phantom'`, service-product exclusion, `sequence, product_id, id` ordering). A missing product is the empty BoM `_bom_find` returns by default, so the caller's map may omit it. |
| `mrp.bom.explode` | `mrp_bom.py:455-510` | `explodeBom` (`@odoo/addon-mrp`) | **Ported** in [mrp-explosion.md](mrp-explosion.md); this package only supplies the input. |
| `mrp.bom.line._skip_bom_line` and `never_attribute_values` | `mrp_bom.py:578-606, 773-787` | `shouldSkipLine` input | **Gap**: variant matching is not ported; the predicate receives the line and the current product id. |
| `uom.uom._compute_quantity` | `uom_uom.py:142-199` | `computeQuantity` (`@odoo/addon-uom`) | **Ported** in [currency-uom.md](currency-uom.md); the Product Unit digits are an input. |
| `res.currency.round` / `is_zero` | `res_currency.py:289-333` | `roundCurrency` / `isCurrencyZero` (`@odoo/pkg-currency`) | **Ported** in [currency-uom.md](currency-uom.md); the currency rounding is an input. |

## Odoo test mapping

| Odoo test | Source | Rewrite test | Status |
| --- | --- | --- | --- |
| `test_sale_mrp_kit_sale_price_with_different_uoms` | `test_delivery_mrp_kit.py:22-80` | `a kit sold with different component UoMs splits its price over the components` | **Ported**: the Odoo test is a database flow (SO, picking validation); the pure expectation `[92, 138]` and `sum == price_total` is rebuilt with plain values. |
| `test_sale_price_repartition_on_kit_product` | `test_delivery_mrp_kit.py:82-162` | `each kit sale line is repartitioned over its exploded components` | **Ported** for the kit move lines `[36.8, 73.6, 110.4, 0, 115, 172.5]`; the direct comp 1 line (`46`) is the base compute Gap. |

## Gaps

- **Base compute.** `stock_delivery`'s `_compute_sale_price`
  (`addons/stock_delivery/models/stock_move.py:79-95`) is a different addon
  and is not ported. It computes a non-kit line's tax-included delivered value
  from the sale line and falls back to `list_price * qty` in the product UoM.
  `computeKitSalePrices` returns those lines in `otherMoveLineIds` for the
  caller to run it.
- **`_bom_find`.** The phantom BoM lookup (company filter, picking type,
  sequence ordering, active filter, service exclusion) needs the ORM. The
  caller supplies `phantomBomsByProduct`.
- **Variant skipping.** `_skip_bom_line` and `never_attribute_values` are not
  ported; `shouldSkipLine` is an optional predicate.
- **Recordset ordering.** `stock.move.line._order` is
  `result_package_id desc, id` and `stock.move._order` is `sequence, id`.
  The residue correction picks the first kit line of a sale line in the input
  array order; the caller must pass lines in Odoo's order.
- **Empty recordsets.** A move without a sale line and a product without a
  phantom BoM are modeled as `null`/`missing map entry`, matching Odoo's
  empty-recordset and `defaultdict(empty mrp.bom)` semantics.
- **Views, manifest, i18n and access rules** are out of scope (storage/UI).

## Verified versus unknown

**Verified** by `packages/addon-mrp-delivery/tests/kit-repartition.test.ts`
and `tests/kit-fallbacks.test.ts` (6 tests): both Odoo kit cases rebuilt with
plain values, the rounding-residue correction, the missing-BoM and
zero-explosion fallbacks, the no-sale-line fallback and the kit/non-kit
partition. No differential run against a live
Odoo is included in this slice.

**Unknown**: the base `stock_delivery` compute (taxes, sale line product match,
UoM conversion of the delivered quantity), `_bom_find` selection against real
BoMs, `_skip_bom_line` variant matching, real currency rounding values, and the
ORM compute/store/depends wiring (`quantity`, `uom_id`, `product_id`,
`move_id.sale_line_id`, `price_reduce_taxinc`), contexts, access rules and DML.
Kit repartition is verified only for the pure values above, not against a live
Odoo database.
