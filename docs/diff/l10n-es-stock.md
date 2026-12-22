# Spain stock DeCA

## Scope

Odoo 20 `l10n_es_stock` (Spain - Stock - DeCA) generates the DeCA
(Documento electrónico de Control Administrativo) from deliveries. It depends
on `l10n_es` and `stock` and extends four behaviors: a DeCA attachment
history on `stock.picking`, a picking count and window action on
`ir.attachment`, a generation wizard, and the DeCA report values that group
deliveries by destination.

This slice adds `packages/addon-l10n-es-stock`, a deep module with one root
entry point, `index.ts`, and `lib/` private. Records are plain values (ids,
names, state, operation-type code), so the package imports no other addon and
declares no tier in `.dependency-cruiser.cjs`. Tests import the package
through its root entry only.

Out of scope: views and menus (`views/stock_picking_views.xml`,
`wizard/l10n_es_deca_wizard_views.xml`), the report template and paperformat
(`report/report_picking_deca.xml`), security (`security/ir.access.csv`),
assets (`static/src/css/report_picking_deca.scss`) and i18n
(`i18n/l10n_es_stock.pot`). Every ORM create/write/search/ref, the access
token, the QWeb PDF rendering and the inherited CMR goods computation are also
out of scope; the pure functions take their results as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/l10n_es_stock/` unless stated otherwise).

"Ported" means the pure body is in `addon-l10n-es-stock` and unit-tested; it
does not mean the ORM wiring or DML around it is ported. English source
strings are returned; the Spanish translations are not ported.

## Method mapping

### `stock.picking` (`models/stock_picking.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `country_code` related field | `10` | none | **Out of scope**: a plain related field (`company_id.account_fiscal_country_id.code`) with no compute body; the company value is the caller's. |
| `l10n_es_deca_attachment_ids` | `12-20` | none | **Out of scope**: Many2many storage. The domain over it is ported on `ir.attachment`. |
| `action_l10n_es_print_deca` | `22-41` | `planDecaPrint` | **Ported**: the outgoing filter, the draft/cancel refusal with the joined delivery names, and the wizard action context carrying the outgoing ids in recordset order. **Out of scope**: the `UserError` raise and the action dispatch. Evidence: `tests/stock-picking.test.ts`, 6 tests. |

### `ir.attachment` (`models/ir_attachment.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `l10n_es_deca_picking_count` | `9` | none | **Out of scope**: a stored integer and its compute wiring. |
| `_compute_l10n_es_deca_picking_count` | `11-13` | `computeDecaPickingCounts`, `decaPickingSearchDomain` | **Ported**: the per-attachment count of pickings whose attachment links intersect its ids (`in` on a Many2many). **Out of scope**: `search_count`. Evidence: `tests/ir-attachment.test.ts`, 5 tests. |
| `action_l10n_es_open_deca_pickings` | `15-28` | `planOpenDecaPickings` | **Ported**: the list action on the searched picking ids, with `stock.vpicktree`, a new target, `create: false`, and the `Deliveries of %s` name. **Out of scope**: `ensure_one`, the search and `env.ref` (the view id is an input). Evidence: `tests/ir-attachment.test.ts`, 2 tests. |

### `l10n_es.deca.wizard` (`wizard/l10n_es_deca_wizard.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `picking_ids`, plate, observation and contact fields | `10-23` | inputs | **Out of scope**: ORM fields and their required/help metadata. |
| `action_generate_deca` | `25-58` | `planDecaGeneration` (`buildDecaAttachmentName`, `buildDecaContentUrl`, `buildDecaReportData`, `buildDecaDownloadAction`) | **Ported** as the pure mapping: the attachment name (first and last delivery), the attachment values (model and first picking), the access-token URL, the report data keys, and the download action. **Out of scope**: `ensure_one`, creating/linking the attachment, `generate_access_token`, `_render_qweb_pdf`, writing `raw` and the action dispatch. Evidence: `tests/deca-wizard.test.ts`, 7 tests. |

### `report.l10n_es_stock.report_deca` (`report/report_picking_deca.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_inherit = report.stock_fleet.report_cmr` | `8` | none | **Out of scope**: the inherited helper lives in `addons/stock/report/report_picking_cmr.py:48-...` (see the next row). |
| `_get_report_values` | `11-32` | `planDecaReport`, `pickingConsigneeId` | **Ported**: `browse(docids)` deduplication, the outgoing filter, the `(partner_id, consignee)` key with the sale-partner consignee, the first-seen group order, and `docs`. **Out of scope**: the `uom` refs (`:13-14`), the `pickings_data` call (`:21-24`) and the returned values dict (`:26-32`). Evidence: `tests/report.test.ts`, 8 tests. |
| `_get_pickings_data` (inherited) | `stock/report/report_picking_cmr.py:48-...` | none | **Out of scope**: it reads packages, move lines, weights, volumes, products, UoMs, languages, carriers and warehouses; the DeCA template consumes its `goods_rows`, `reference`, `notes`, `sender_id`, `consignee_id`, `delivery_address` and pack counts. No part is specific to this addon. |

### Views, data and assets

**Out of scope**: the picking form inheritance and server action
(`views/stock_picking_views.xml`), the wizard form
(`wizard/l10n_es_deca_wizard_views.xml`), the DeCA template, goods table,
paperformat and report action (`report/report_picking_deca.xml`), the access
rule (`security/ir.access.csv`), the stylesheet
(`static/src/css/report_picking_deca.scss`) and the translation catalog
(`i18n/l10n_es_stock.pot`).

## Unknown

- The Many2many `picking_ids` order: the relation declares no `_order`, so the
  port takes the caller's array order as recordset order.
- The rendered DeCA (QWeb values, PDF layout, QR/barcode image, download URL
  behavior) and the Spanish translations.
- The inherited CMR goods payload (rows, weights, volumes, packages, notes and
  references), which belongs to the stock report.

## Evidence

- Package: `packages/addon-l10n-es-stock` (`index.ts` public, `lib/` private).
- Source: `odoo-old/addons/l10n_es_stock/` at `67611077d3ee`; the addon ships
  no Odoo tests, so expected values are transcribed from the method bodies.
- Tests: 28 passing (`bun test`), `bun check` reports no type errors, and
  `depcruise packages/addon-l10n-es-stock` reports no dependency violations.
