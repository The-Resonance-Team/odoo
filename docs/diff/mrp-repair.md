# MRP repair bridge

## Scope

Odoo 20 `mrp_repair` keeps its behavior in `addons/mrp_repair/models/`
(`repair.py`, `production.py`, `stock_move.py`). This slice ports the pure
computes, decisions, value shaping and action builders into
`packages/addon-mrp-repair`: one root entry point,
`packages/addon-mrp-repair/index.ts`, with `lib/` private and tests importing
only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-mrp-repair` sits in tier 1, with no package dependencies.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure body is in `addon-mrp-repair` and unit-tested; it
does not mean the ORM wiring, access rules, views, crons or DML around it are
ported.

## Method mapping

### `repair.order` (`repair.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `production_count` field / `_compute_production_count` | `9-18` | `computeProductionCount` in `lib/production-count.ts` | **Ported, verified**: length of `reference_ids.production_ids`. Evidence: `tests/mrp-repair.test.ts`, 1 test. |
| `create` / `write` / `action_explode` | `20-47` | none | **Gap**: BoM search/explode, UoM conversion, phantom line creation, unlink and create are storage-backed; the phantom value shaping is ported as `preparePhantomLineVals` and `preparePhantomMoveValues`. |
| `action_view_mrp_productions` | `49-65` | `planMrpProductionsAction` in `lib/view-actions.ts` | **Ported, verified**: single opens form, several open list filtered on ids. Evidence: `tests/mrp-repair.test.ts`, 3 tests. |
| `_get_action_add_from_catalog_extra_context` | `67-75` | `getActionAddFromCatalogExtraContext` in `lib/catalog-extra-context.ts` | **Ported, verified**: component product ids and `search_default_bom_parts` flag. Evidence: `tests/mrp-repair.test.ts`, 3 tests. |

### `mrp.production` (`production.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `repair_count` field / `_compute_repair_count` | `9-18` | `computeRepairCount` in `lib/repair-orders.ts` | **Ported, verified**: length of `_get_repair_orders()`. Evidence: `tests/mrp-repair.test.ts`, 1 test. |
| `_get_repair_orders` | `20-22` | `getRepairOrderIds` in `lib/repair-orders.ts` | **Ported, verified**: union of `move_dest_ids` and `reference_ids.move_ids` repair ids, de-duplicated. Evidence: `tests/mrp-repair.test.ts`, 1 test. |
| `action_view_repair_orders` | `24-37` | `planRepairOrdersAction` in `lib/view-actions.ts` | **Ported, verified**: single opens form, several open list filtered on ids. Evidence: `tests/mrp-repair.test.ts`, 2 tests. |

### `stock.move` (`stock_move.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_prepare_phantom_line_vals` | `81-93` | `preparePhantomLineVals` in `lib/phantom-line.ts` | **Ported, verified**: create dict shaping. Evidence: `tests/mrp-repair.test.ts`, 1 test. |
| `_prepare_phantom_move_values` | `7-11` | `preparePhantomMoveValues` in `lib/phantom-line.ts` | **Ported, verified**: adds `repair_id` when present. Evidence: `tests/mrp-repair.test.ts`, 2 tests. |

## Gaps

- `repair.order.create` / `write` / `action_explode`: phantom BoM search, explosion, UoM conversion, unlink and create are storage-backed; only the value shaping (`preparePhantomLineVals`, `preparePhantomMoveValues`) is ported.
- `mrp.production._compute_repair_count` depends on `move_dest_ids` and `reference_ids.move_ids` recordsets; the caller must supply the repair ids.
- `repair.order._get_action_add_from_catalog_extra_context` spreads `super()`; the base part stays with the caller.
