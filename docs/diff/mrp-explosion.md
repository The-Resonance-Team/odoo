# MRP BoM explosion

## Scope

Odoo 20 `mrp.bom` flattens a BoM into its components through two methods.
`_get_exploded_bom_data` (`mrp_bom.py:512-529`) walks the resolved child BoM
lines and returns line ids in hierarchy order plus a subassembly count; it
carries no quantities and is the `explodeBomLines` already ported in
[mrp-master.md](mrp-master.md). `explode` (`mrp_bom.py:455-510`) is the
quantity-carrying explosion used by manufacturing orders, kit procurement,
unbuild and stock moves. This slice adds the latter to `packages/addon-mrp` as
`explodeBom`, with the plain-value result types `BomExplosion`,
`BomExplosionBom` and `BomExplosionLine`.

`packages/addon-mrp` is a deep module: one root entry point,
`packages/addon-mrp/index.ts`, and a private `lib/`. The explosion reuses the
`BomRef`/`BomLineRef` plain-value view of the production move slice and
`@odoo/addon-uom` for `uom.uom._compute_quantity` and `uom.uom.round`
(`computeQuantity`, `roundProductUnit`). Odoo references are to the pinned
`odoo-old` 20.0 checkout at commit `67611077d3ee`.

## Method mapping

### `mrp.bom` and `mrp.bom.line` (`mrp_bom.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_exploded_bom_data` | `512-529` | `explodeBomLines` (`mrp-bom-counts.ts`) | **Ported** in the master-data slice, verified for flat lines, nested lines in depth-first order and a child BoM with no lines. Odoo 20 returns ids and a count only, so there is no quantity to port here. |
| `explode` | `455-510` | `explodeBom` | **Ported** for the line traversal, phantom BoM expansion, UoM conversion and line rounding. Verified for one-level and two-level BoMs, phantom division, UoM conversion, UP rounding, depth-first hierarchy order, an empty phantom BoM, a normal child BoM, a skipped line and kit reuse in sibling lines (`mrp/tests/test_bom.py:47-84` supplies the one-level and rounding cases). |
| `_prepare_bom_done_values` | `824-826` | `BomExplosionBom` | **Ported** as plain values: `qty`, `product` id, `original_qty` and `parent_line` as a line id (null for the root). |
| `_prepare_line_done_values` | `828-830` | `BomExplosionLine` | **Ported** as plain values: the line, `qty`, `product` id, `original_qty` and the parent line id. |
| `_round_last_line_done` | `531-533` | none | **Out of scope**: an identity hook that other addons override. |
| `_bom_find_domain`, `_bom_find` | `402-453` | `phantomBomsByProduct` input | **Gap**: ORM search. The caller supplies product id -> phantom BoM with Odoo's `bom_type='phantom'` filter, picking type, company, active filter, service-product exclusion and `sequence, product_id, id` ordering. |
| `_skip_for_no_variant`, `_skip_bom_line` | `578-606, 773-787` | `shouldSkipLine` input | **Gap**: `product.product._match_all_variant_values` and `never_attribute_values` are not ported; the predicate receives the line and the current product id. |
| `_compute_child_bom_id`, `_compute_child_line_ids` | `712-726` | not read | **Gap**: the child BoM is resolved by the caller into `phantomBomsByProduct`; the stored `child_bom_id`/`child_line_ids` fields of the line are not used. |
| `_check_bom_cycle` | `144-192` | `findBomCycle` | **Ported** in the master-data slice. `explode` itself has no cycle guard in Odoo; see the difference below. |
| `bom_cost_share_cache` context | `456` | none | **Not ported**: the context cache is read by `purchase_mrp`'s line-values override, not by the core explosion. |

## Phantom BoMs and kits

In Odoo a "kit" is a product whose BoM has `type = 'phantom'`. `explode` looks
up sub-BoMs only through `_bom_find(..., bom_type='phantom')`, so:

- a component with a phantom BoM is **replaced** by that BoM's lines; the
  component itself is not returned as a consumed line;
- the replacement quantity is `line_qty / phantom.product_qty`, converted from
  the component line UoM to the phantom BoM UoM **without rounding**;
- a component with a normal BoM (or no BoM) is a flattened component, and its
  quantity is rounded **UP** at the `Product Unit` precision;
- the root BoM's own `product_qty` does not scale the initial multiplier;
  Odoo callers convert and divide before calling `explode`
  (`mrp_production.py:657`).

## Differences from Odoo

- **Cycle guard.** Odoo rejects a phantom cycle when a BoM is written
  (`_check_bom_cycle`, a `ValidationError`) and `explode` has no runtime guard:
  a cycle that reached it would loop forever. Because this pure port has no
  database constraint, `explodeBom` throws `BoM explosion cycle detected:
  <bom ids>` when the same phantom BoM repeats on one branch. This is an
  intentional safety difference, not parity.
- **Zero batch size.** Odoo's Python division raises `ZeroDivisionError`;
  `explodeBom` throws `float division by zero: BoM batch size is zero`, the
  message style the package already uses for zero BoM batch sizes.

## Verified versus unknown

**Verified** by `packages/addon-mrp/tests/mrp-bom-explosion.test.ts` (13 tests):
the pure cases listed in the method table, with expected values transcribed from
`explode` and the cited Odoo tests. No differential run against a live Odoo is
included in this slice.

**Unknown**: `_bom_find` selection against real BOMs (product-specific versus
template BOMs, sequence ties, picking type, company, active records),
`_skip_bom_line` variant matching and `never_attribute_values`, the
`bom_cost_share_cache` and `purchase_mrp` line values, `_round_last_line_done`
overrides, by-products (not part of `explode`'s return), service products,
the UoM hierarchy and factor values themselves (owned by
[currency-uom.md](currency-uom.md)), kit availability recursion in stock
(`qty_available`), workorder/operation recreation from the returned BoMs, and
ORM compute/store/depends wiring, contexts, access rules and DML. Phantom and
kit behavior is verified only for the pure traversal above, not against a live
Odoo database.
