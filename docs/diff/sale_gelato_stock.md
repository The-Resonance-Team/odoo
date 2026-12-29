# Sale Gelato Stock bridge

## Scope

Odoo 20 `sale_gelato_stock` (Gelato/Stock bridge) prevents stock-rule launch
for Gelato-backed sale order lines so no pickings are created for
print-on-demand products fulfilled by Gelato. The addon has one model file
(10 lines of logic) and depends on `sale_gelato` and `sale_stock`.

This slice adds `packages/addon-sale-gelato-stock`, a deep module with one
root entry point, `index.ts`, and `lib/` private. It sits in tier 6 of
`.dependency-cruiser.cjs` (above `addon-sale-stock`, tier 5) and declares
`@odoo/addon-sale-stock` as a workspace dependency. Tests import the package
through its root entry only.

Out of scope: the ORM `_inherit` override and `super()` delegation, stock
rule / procurement / picking / move creation, the Gelato fulfillment and
webhook flow, `sale_gelato` product fields and synchronization
(`gelato_product_uid` storage/compute), controllers, views, data, i18n and
the manifest `auto_install` wiring.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sale_gelato_stock/`).

"Ported" means the pure decision is in `addon-sale-gelato-stock` and
unit-tested; it does not mean the ORM wiring is ported.

## Method mapping

### `sale.order.line` (`models/sale_order_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_action_launch_stock_rule` | `13-16` | `isGelatoProductLine`, `selectStockRuleLaunchLines` | **Ported** for the filtering decision: lines whose `product_id.gelato_product_uid` is truthy are Gelato lines and are excluded from stock-rule launch; the remaining lines are the ones passed to the `sale_stock` super. The `super()` call, `**kwargs` forwarding and actual stock-rule execution are out of scope. Evidence: `tests/stock-rule-launch.test.ts`, 9 tests. |

## Verified versus unknown

**Verified** by `packages/addon-sale-gelato-stock/tests/` (9 tests in one
file): a non-empty `gelatoProductUid` marks a Gelato line; empty string,
`false`, `null`, `undefined` and missing product/UID are not Gelato;
mixed inputs keep only non-Gelato lines in order; all-Gelato, no-Gelato and
empty inputs; the input array is not mutated.

**Unknown / not ported in this workspace**:

- The `addon-sale-gelato` package is not present in this workspace, so the
  manifest dependency on `sale_gelato` cannot be represented as a workspace
  package import. The pure port models the `gelatoProductUid` signal as input
  data; the producer of that signal (Gelato product sync/field) is unported
  here.
- The ORM `super(SaleOrderLine, self - gelato_lines)._action_launch_stock_rule`
  delegation and interaction with `sale_stock`'s stock-rule launch.
- Whether Odoo treats any non-string truthy `gelato_product_uid` value as a
  Gelato marker in practice (the field is a `Char`; the port treats only
  non-empty strings as Gelato).

## Intentional differences

- Odoo recordsets become plain readonly arrays; line identity is preserved by
  reference.
- Odoo's falsy Char (`False` / empty string) is represented as `null`,
  `undefined`, `false` or `''`; all are treated as non-Gelato.
- The decision is exposed as pure functions instead of an ORM method override.
- No workspace dependency on a missing `addon-sale-gelato` package is
  declared; the dependency is recorded here and reflected by tier placement
  above `addon-sale-stock`.

## Evidence

- `odoo-old/addons/sale_gelato_stock/__manifest__.py`
- `odoo-old/addons/sale_gelato_stock/__init__.py`
- `odoo-old/addons/sale_gelato_stock/models/__init__.py`
- `odoo-old/addons/sale_gelato_stock/models/sale_order_line.py`
- `odoo-old/addons/sale_gelato/models/product_product.py` (`gelato_product_uid` field, source of the marker)
- The tests under `packages/addon-sale-gelato-stock/tests/`
