# Spain stock batch DeCA

## Scope

Odoo 20 `l10n_es_stock_batch` (Spain - Stock - DeCA Batch Transfers) adds a
DeCA attachment aggregate and a DeCA print action to `stock.picking.batch`.
The addon is 25 lines of Python: a related country code, a computed Many2many
of `ir.attachment` ids, and an action that delegates to `stock.picking`'s
`action_l10n_es_print_deca` from the `l10n_es_stock` dependency
(`__manifest__.py` depends on `l10n_es_stock`).

This slice adds the pure behavior in `packages/addon-l10n-es-stock-batch`: one
root entry point, `packages/addon-l10n-es-stock-batch/index.ts`, with `lib/`
private. Tests import only that root file. The package declares no workspace
dependency: the port takes plain values, so there is no import of another addon
and no `ADDON_TIERS` entry in `.dependency-cruiser.cjs`; the tier order, not
an import, would represent the Odoo dependency if one were added later.

Because the batch action is a one-line delegation, the port of
`stock.picking.action_l10n_es_print_deca` is included: the batch addon has no
action behavior of its own to port otherwise. That method belongs to
`l10n_es_stock`; this package carries it locally only because no
`l10n_es_stock` port exists in this tree, and a future one should own it. The
rest of `l10n_es_stock` is out of scope.

Out of scope: views (`views/stock_picking_batch_views.xml` and the Spanish
picking views), i18n, manifest data loading, ORM/DML, the `l10n_es.deca.wizard`
generation, the DeCA PDF report, and the `ir.attachment` picking count/action.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_es_stock_batch/` and `addons/l10n_es_stock/`
unless stated otherwise). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-l10n-es-stock-batch` and
unit-tested; it does not mean the ORM wiring, the view or the report is ported.
Neither addon ships tests, so every case derives from the source.

## Method mapping

### `stock.picking.batch` (`l10n_es_stock_batch/models/stock_picking_batch.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `country_code` related field | `10` | `computeCountryCode` | **Ported**: the related chain `company_id.account_fiscal_country_id.code` (same field as `l10n_es_stock/models/stock_picking.py:10`) yields the fiscal country code, or null when the company, country or code is unset (Odoo False). `account_fiscal_country_id` itself is a stored computed many2one (`addons/account/models/company.py:211-217`); its computation is the caller's. Evidence: `tests/company.test.ts`, 2 tests. |
| `_compute_l10n_es_deca_attachment_ids` | `19-22` | `computeBatchDecaAttachmentIds` | **Ported**: the compute assigns `picking_ids.l10n_es_deca_attachment_ids` to the batch. A Many2many read on a multi-record recordset returns one recordset without duplicates, first occurrence first (`odoo/orm/fields_relational.py:727-731` with `odoo/tools/misc.py:1181-1192`). The per-picking id lists are inputs in picking recordset order; each list is in the comodel read order (`ir.attachment._order = 'id desc'`, `odoo/addons/base/models/ir_attachment.py:99`). An empty batch gives []. Evidence: `tests/deca-attachments.test.ts`, 6 tests. |
| `action_l10n_es_print_deca` | `24-25` | `planBatchDecaAction` | **Ported** for the plan: one call on the whole `picking_ids` recordset, so the delegated method runs once with all pickings as self and the batch plan is `planPickingDecaAction(pickings)`. An empty batch still runs it and gets the delivery-only error. Evidence: `tests/deca-action.test.ts`, 2 tests. Opening the action is the caller's. |

### `stock.picking` (`l10n_es_stock/models/stock_picking.py`, delegated to)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `action_l10n_es_print_deca` | `22-41` | `selectDecaDeliveries`, `planPickingDecaAction` | **Ported** for the plan: only outgoing pickings are kept (:23), no delivery raises "The DeCA can only be printed for deliveries." (:24-25), a draft or cancelled delivery raises the message naming them joined by ", " in recordset order (:27-32), otherwise the DeCA wizard window action carries `default_picking_ids` = the deliveries' ids (:34-41). The port returns `{ kind: 'error', message }` instead of raising UserError. Evidence: `tests/deca-action.test.ts`, 7 tests. |

### `l10n_es_stock` parts not reached by the batch addon

| Odoo 20 element | Source | Status |
| --- | --- | --- |
| `stock.picking.l10n_es_deca_attachment_ids` Many2many storage | `12-20` | **Out of scope**: schema and relation storage; the compute port consumes its resolved ids. |
| `ir.attachment.l10n_es_deca_picking_count` compute | `ir_attachment.py:8-12` | **Out of scope**: a `search_count` over pickings, ORM/SQL. |
| `ir.attachment.action_l10n_es_open_deca_pickings` | `ir_attachment.py:14-24` | **Out of scope**: a window action over a search result with a view xmlid. |
| `l10n_es.deca.wizard.action_generate_deca` | `wizard/l10n_es_deca_wizard.py:21-54` | **Out of scope**: creates the attachment, renders the report and returns a URL action. |
| `report.l10n_es_stock.report_deca` | `report/report_picking_deca.py` | **Out of scope**: report rendering and grouping. |

### Data files

| Odoo 20 file | Status |
| --- | --- |
| `l10n_es_stock_batch/views/stock_picking_batch_views.xml` | **Out of scope**: the form inherit (button invisible when `country_code != 'ES'` or the batch is draft/cancelled; DeCA page invisible when not Spanish or no attachment) and the server action. |
| `l10n_es_stock_batch/i18n/l10n_es_stock_batch.pot` | **Out of scope**: translations. The port returns the English source strings. |
| `l10n_es_stock_batch/__manifest__.py` | **Out of scope**: `auto_install` and data loading are deployment configuration. |

## Verified versus unknown

**Verified** by `packages/addon-l10n-es-stock-batch/tests/` (17 tests in three
files): the fiscal country code chain and its null cases; the attachment union
order, deduplication, empty inputs and input immutability; the outgoing filter
and its recordset uniqueness, both error messages, the blocking states, the
error names, the wizard action values and the batch delegation. Expected values are transcribed from the Odoo
source. No differential run against a live Odoo is included.

**Unknown**:

- The recordset order of `picking_ids` (stock.picking `_order`,
  `addons/stock/models/stock_picking.py:22`) and of each picking's attachments:
  the port takes the resolved order as input and preserves it.
- The translations of the two error messages and the action name.
- The view visibility rules, the server action and the wizard/report behavior.
- Whether a caller ever invokes the batch action on a batch spanning several
  picking types; the port handles it like Odoo (only outgoing pickings count).

## Intentional differences

- Odoo's `False` is `null`, and recordsets are plain readonly values keyed by
  `bigint` ids.
- Odoo raises `UserError`; `planPickingDecaAction` and `planBatchDecaAction`
  return a plan with the same message, and the caller raises.
- The computed Many2many returns the id list, not an `ir.attachment` recordset.
- The window action is returned as values with Odoo's keys; opening it is the
  caller's.

## Evidence

- `odoo-old/addons/l10n_es_stock_batch/models/stock_picking_batch.py`,
  `views/stock_picking_batch_views.xml`, `__manifest__.py`
- `odoo-old/addons/l10n_es_stock/models/stock_picking.py`,
  `models/ir_attachment.py`, `wizard/l10n_es_deca_wizard.py`
- `odoo-old/odoo/orm/fields_relational.py` (multi-record Many2many conversion),
  `odoo-old/odoo/tools/misc.py` (`unique`),
  `odoo-old/odoo/addons/base/models/ir_attachment.py` (`_order`)
- `odoo-old/addons/stock/models/stock_picking.py` (`_order`)
- The tests under `packages/addon-l10n-es-stock-batch/tests/`
