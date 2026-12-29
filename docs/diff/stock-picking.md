# Stock picking web write surface

## Scope

`stock.picking` header writes and the `move_line_ids` one2many line relation,
served through the generic web model write engine
(`apps/api/src/web/web.writes.ts`, `web.writes.relations.one2many.ts`,
`web.writes.values.ts`, `web.x2many.ts`) with the mapping in
`apps/api/src/web/web.writes.stock-picking.ts`,
`web.writes.stock-move-line.ts` and the read descriptors in
`web.models.picking.ts` and `web.models.stock-move-line.ts`.
Odoo 20 source: `odoo-old/addons/stock/models/stock_picking.py` (pinned
`67611077d3ee`), `stock_picking_type.py`, `stock_move_line.py`,
`odoo/orm/fields_relational.py` and `odoo/orm/models.py`.
Storage: `packages/pkg-db/prisma/models/stock_movement.prisma`.

## Method mapping

| Odoo 20 source | Rewrite entry point | Status |
| --- | --- | --- |
| `stock_picking.py:34-161` field definitions | `pickingFields`, `pickingColumns`, `pickingMany2one` | **Served** for the header fields of `web.models.picking.ts` plus `note`; `display_name` and computed `state` are read-only. No `active` field exists in Odoo 20 or Prisma. |
| `stock_picking.py:25-32`, `:228-230`, `:525-553`; `stock_picking_type.py:60-65, 190, 218` | `pickingDefaultValues` | **Served** with 400 on missing operation-type reference; static defaults `priority: '0'`, `is_locked: true`, `show_return: true`. |
| `stock_picking.py:121` `move_line_ids = fields.One2many('stock.move.line', 'picking_id', 'Operations')` | `pickingWrites.one2many.move_line_ids`, `stockMoveLineCreateDefaults` | **Served** commands 0-6 over `StockPicking.moveLines -> StockMoveLine.pickingId` (nullable, `onDelete: SetNull`); minimal line field map and read descriptor; 400 on missing NOT NULL references. |
| `models.py:create, write, unlink, default_get, copy`; `web/models.py:192 web_save, :309 web_unlink` | `web.writes.ts` generic engine | **Served** with strict value validation, session policy and one interactive transaction; no sequence names, move creation/sync, workflow buttons or quant/lot effects. |

## Verified against Odoo 20

- Odoo 20 has **no** `move_ids_without_package` or
  `move_line_ids_without_package` (`grep` over `addons/stock/models/` is
  empty). `stock_picking.py:96` defines `move_ids` (with
  `domain=[('is_scrap', '=', False)]`) against `stock.move` and
  `stock_picking.py:121` defines `move_line_ids` against `stock.move.line`.
  The stored relation is `StockPicking.moveLines -> StockMoveLine` via the
  nullable `pickingId` column; the rewrite therefore exposes `move_line_ids`
  and projects it as numeric ids, leaving `move_ids` unserved.
- `stock.picking` has no `active` field in Odoo 20; `action_archive`,
  `action_unarchive` and `toggle_active` reject with 400 naming the missing
  field (`odoo/orm/models.py:5282-5297`), as on `sale.order`.
- `picking_type_id` is the only field required from the client
  (`stock_picking.py:99-102`); `location_id`, `location_dest_id` and
  `move_type` are required stored computes with `precompute=True`
  (`:50-53, 88-96`), derived here from the `StockPickingType` row
  (`defaultLocationSrcId`, `defaultLocationDestId`, `moveType`, `companyId`).
  Missing reference data is a 400, never an invented id.
- Command CREATE(0) sets `pickingId` to the parent, overriding any
  `picking_id` in the values dict (`fields_relational.py:1088`); UNLINK(3),
  CLEAR(5) and SET(6) null the inverse FK instead of deleting lines
  (`fields_relational.py:1052-1060`) because `StockMoveLine.pickingId` is
  nullable. CREATE(0) derives `companyId` from the parent picking
  (`stock_move_line.py:349-356`), `locationId`/`locationDestId` from the
  parent (`:136-147`) and `uomId` from the product's template UoM or the
  `uom.product_uom_unit` xmlid (`:105-112`).
- CREATE(0)/UPDATE(1) validate comodel fields/types before SQL; explicit
  false/null on `company_id`, `uom_id`, `location_id` or `location_dest_id`
  is a 400, and unknown related ids fail inside the transaction so the header
  and earlier commands roll back.

## Intentional differences and limits

- No `stock.move` creation or synchronisation, no stock reservation or quants,
  no lot/serial or quality checks, no packaging integrity checks, no
  `quantity_product_uom` UoM conversion (`stock_move_line.py:171-174`) and
  no `_check_positive_quantity` (`:186-189`).
- No picking workflow button effects: `action_confirm`, `action_assign`,
  `button_validate`, `action_cancel`, `_action_done`, backorders and returns
  are not ported. `state` is not writable here even though it is a stored
  column; Odoo computes it from `move_ids` (`stock_picking.py:330-376`).
- No sequence-based `name` generation (`stock_picking.py:674-700`), no
  `_autoconfirm_picking` (`:1404-1418`), no `scheduled_date` inverse onto
  moves (`:460-467`), no supplier/customer partner location overrides
  (`:525-553`) and no done/cancel `picking_type_id` write guard
  (`:704-705`). `unlink` does not cancel or unlink moves (`:754-757`);
  Prisma's `onDelete: SetNull` leaves `StockMove.pickingId` and
  `StockMoveLine.pickingId` null.
- Commands run sequentially in the transaction, whereas Odoo's
  `One2many.write_batch` defers comodel `create`/`delete`/link writes until
  `flush()` and skips CLEAR(5)/SET(6) unlinking in creation mode
  (`fields_relational.py:1049-1118`). Comodel domains, access rights and
  record rules are absent; the coarse internal-user session policy applies.
- `copy` duplicates writable header columns only (no line duplication), and
  `web_save` ignores pending attachments and `next_id`.

## Unknown

- Exact Odoo serialization of the `stock.move.line` line commands when a
  live picking has existing `stock.move` rows, quant reservations or packages;
  no differential run against a live Odoo 20 instance is included.
- Per-company record-rule and `check_company` behavior on pickings and lines
  under multiple companies.

Evidence: `odoo-old/addons/stock/models/{stock_picking,stock_picking_type,stock_move_line}.py`
at `67611077d3ee`, `odoo-old/odoo/orm/{models,commands,fields_relational}.py`,
`packages/pkg-db/prisma/models/stock_movement.prisma`, and the tests
`apps/api/src/web/web.models.picking.spec.ts`,
`web.writes.stock-picking.spec.ts` and
`web.writes.stock-picking.validation.spec.ts`.