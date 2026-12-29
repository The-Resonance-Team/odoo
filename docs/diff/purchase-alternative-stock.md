# Purchase alternative stock

## Scope

Odoo 20 `purchase_alternative_stock` bridges `purchase_alternative` and
`purchase_stock`: it shows the vendor on-time delivery rate on alternative PO
lines and carries stock picking/move linkage when an alternative PO is created.
Its Python side is two small model files and one wizard override:
`models/purchase.py` (23 lines) and
`wizard/purchase_alternative_create.py` (24 lines). The rest of the addon is
views, i18n and the manifest (`auto_install: True`).

The rewrite lives in `packages/addon-purchase-alternative-stock`: one root
entry point, `index.ts`, with `lib/` private (on-time rate percent and the
alternative wizard value merges). Tests import only the root file.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/purchase_alternative_stock/` unless stated otherwise).
Line numbers are that checkout's.

"Ported" means the pure body is in `addon-purchase-alternative-stock` and
unit-tested; it does not mean the ORM compute wiring, related field, Command
objects, views or stock move creation around it is ported.

## Method mapping

### `purchase.order` (`models/purchase.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `on_time_rate_perc` field | `9` | none | **Out of scope**: field storage/compute wiring. The value is the output of the ported function. |
| `_compute_on_time_rate_perc` | `11-18` | `computeOnTimeRatePerc` | **Ported, verified**: `on_time_rate >= 0` maps to `on_time_rate / 100`, else `-1`. Evidence: `tests/on-time-rate.test.ts` (`_compute_on_time_rate_perc (:12-18)`). |

### `purchase.order.line` (`models/purchase.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `on_time_rate_perc` related field | `24` | none | **Out of scope**: ORM `related="order_id.on_time_rate_perc"` field wiring; no pure decision beyond the order compute. |

### `purchase.alternative.create` (`wizard/purchase_alternative_create.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_alternative_values` | `10-17` | `applyAlternativeStockValues` | **Ported, verified**: copies the origin PO's `picking_type_id` and `reference_ids` onto each super() value; the caller wraps ids in `Command.set()`. Evidence: `tests/alternative-values.test.ts` (`_get_alternative_values (:10-17)`, including the test_04 picking-type and test_06 reference-id expectations from `tests/test_purchase_alternative_stock.py`). |
| `_get_alternative_line_value` | `19-24` | `applyAlternativeLineMoveDest` | **Ported, verified**: adds `move_dest_ids` only when the original line has destination moves; the caller wraps ids in `Command.set()`. Evidence: `tests/alternative-values.test.ts` (`_get_alternative_line_value (:20-24)`, including the test_05 move-linking expectation from `tests/test_purchase_alternative_stock.py`). |

## Gaps

- **`_compute_on_time_rate_perc` depends on `purchase_stock.on_time_rate`**: the source rate compute is owned by `purchase_stock` and is out of scope for this addon; this port only converts an already-computed rate to the widget ratio.
- **Base `purchase_alternative` wizard behavior**: `_get_alternative_values` / `_get_alternative_line_value` only port this addon's stock extensions. The base alternative-PO creation (partner, product copy, destination address, alternative linking) belongs to `purchase_alternative`, which has no package in this repo.
- **ORM/storage/views**: field declarations, `related` wiring, `Command.set()` construction, view XML, manifest `auto_install` and translation records are out of scope.
- **Stock move creation/linking**: the end-to-end effect asserted by Odoo integration tests (confirming the alternative PO, validating pickings, chaining moves) depends on `purchase`/`stock` ORM flows and is not ported; only the pure value-copy decisions are verified.
