# Web write surface

The webclient's write methods on the allow-listed models, served through
`/web/dataset/call_kw` by `apps/api/src/web/web.writes.ts` (public API),
`web.writes.engine.ts` (transaction engine), `web.writes.values.ts` (value
validation and conversion), `web.x2many.ts` (x2many command parser),
`web.writes.relations.ts`, `web.writes.relations.one2many.ts` and
`web.writes.relations.shared.ts` (relation command execution and hooks),
`web.writes.policy.ts` (session write policy),
`web.writes.order-unlink.ts` (sale/purchase parent deletion state guards),
`web.writes.partner.ts` (the `res.partner` mapping, its relation descriptors
and stored computes),
`web.writes.product-template.ts` (the `product.template` mapping and UoM
default),
`web.writes.sale-order.ts` (the `sale.order` mapping and `order_line`
relation descriptor), `web.writes.sale-order.lines.ts` (sales line type/deletion
guards), `web.writes.sale-order.locks.ts` (protected locked-line writes),
`web.writes.context.ts` (explicit business flag normalization),
`web.writes.sale-order.totals.ts` (stored line/order
total recomputation),
`web.writes.purchase-order.ts` (the `purchase.order` mapping and
`order_line` relation descriptor), `web.writes.purchase-order.lines.ts`
(purchase line deletion and display-type command guards), `web.writes.purchase-order.totals.ts`
(stored purchase line/order total recomputation),
`web.writes.stock-picking.ts` (the `stock.picking` mapping, operation-type
defaults and `move_line_ids` relation descriptor),
`web.writes.stock-move-line.ts` (the `stock.move.line` command target and
parent-derived defaults) and `web.models.stock-move-line.ts` (its minimal
comodel read descriptor),
`web.writes.project-task.ts` (the `project.task` mapping, `tag_ids`
relation descriptor and stored stage/state defaults),
`web.writes.crm-lead.ts` (the `crm.lead` mapping, stored-data defaults and
validation), `web.writes.crm-lead.stages.ts` (stored stage lookup) and
`web.writes.crm-lead.states.ts` (create/write state computations),
`web.writes.account-move.ts` (the `account.move` mapping, journal-derived
defaults and `line_ids` relation descriptor),
`web.writes.account-move-line.ts` (the minimal `account.move.line` command
target, parent-derived defaults and command amount intent),
`web.writes.account-move.line-amounts.ts` (command debit/credit/balance
intent), `web.writes.account-move.journal.ts` (journal-derived company and
currency), `web.writes.account-move.guards.ts` (ADR 0016 write/unlink and
old-parent command guards),
`web.writes.account-move.related.ts` (stored related-field refresh),
`web.writes.account-move.totals.ts` (stored line/header total recomputation)
and the extended `web.models.account-move.ts` / `web.models.account-move-line.ts`
read descriptors complete the journal-entry write surface.
The Odoo 20 sources are `odoo/orm/models.py` (create, write, unlink,
name_create, default_get, action_archive/action_unarchive),
`odoo/orm/commands.py` (Command IntEnum),
`odoo/orm/fields_relational.py` (Many2many.write_batch and
One2many.write_batch), `odoo/addons/base/models/res_partner.py`,
`addons/product/models/product_template.py`,
`addons/sale/models/sale_order.py`, `addons/sale/models/sale_order_line.py`,
`addons/purchase/models/purchase_order.py`,
`addons/purchase/models/purchase_order_line.py`,
`addons/project/models/project_task.py`,
`addons/project/models/project_tags.py`,
`addons/project/models/project_task_type.py`,
`addons/project/models/project_project.py`,
`addons/stock/models/stock_picking.py`,
`addons/stock/models/stock_picking_type.py`,
`addons/stock/models/stock_move_line.py`,
`addons/crm/models/crm_lead.py`, `addons/crm/models/crm_stage.py`,
`addons/sales_team/models/crm_tag.py`, `addons/utm/models/utm_mixin.py`,
`addons/account/models/account_move.py`,
`addons/account/models/account_move_line.py` and `addons/web/models/models.py`
(web_save, web_unlink, onchange); the source is `odoo-old` at
`67611077d3ee`. The read projection these methods return through is
documented in [Web client bootstrap](web-bootstrap.md).

## Method mapping

| Odoo 20 source | Rewrite entry point | Status |
| --- | --- | --- |
| `models.py:create` | `web.writes.create` | Served on every model with a write surface (including `res.partner` and `product.template`): one values dict or Odoo's one-element list; returns the new id |
| `models.py:write` | `web.writes.write` | Served on writable models: one values dict applied to every id; returns true |
| `models.py:unlink` | `web.writes.unlink` | Served on writable models; returns true |
| `models.py:default_get` | `web.orm.methods.defaultGet` | Served on every allow-listed model: static `ModelWrites.defaults` plus DB-derived `ModelWrites.defaultValues`, else type defaults |
| `web/models.py:309 web_unlink` | `web.writes.unlink` | Served; Odoo's per-record FK pinpointing is not ported |
| `models.py:name_create` | `web.writes.nameCreate` | Served: creates `{name}` and returns `[id, display_name]` |
| `models.py:copy` (minimal) | `web.writes.copy` | Served: duplicates writable scalar/many2one fields, optional defaults; no x2many/copy_data semantics |
| `commands.py:Command` + `fields_relational.py:Many2many.write_batch` | `web.writes.relations.ts:applyWriteRelations` | Served on `res.partner.category_id`, `project.task.tag_ids` and `crm.lead.tag_ids`: commands 0-6 applied in the parent write transaction |
| `commands.py:Command` + `fields_relational.py:One2many.write_batch` | `web.writes.relations.ts:applyWriteRelations` | Served on `res.partner.child_ids`, `sale.order.order_line`, `purchase.order.order_line` and `stock.picking.move_line_ids`: commands 0-6 applied in the parent write transaction; affected parents include old parents of referenced rows |
| `commands.py:Command` + `fields_relational.py:One2many.write_batch` | `web.writes.relations.ts:applyWriteRelations` | Served on `account.move.line_ids`: commands 0-6 applied in the parent write transaction over `AccountMoveLine.moveId` (cascade), with old-parent immutability guards and amount-intent resolution |
| `sale_order.py:1457 create`, `:1501 write`, `:1477 copy_data`, `:1491 _unlink_except_draft_or_cancel` | `web.writes.ts` + `web.writes.sale-order.ts` + `web.writes.order-unlink.ts` | Served through the generic engine (header values, `order_line` commands and the stored draft/cancel unlink guard); sequence generation, confirmed-order pricelist guard and line duplication on copy are not ported |
| `purchase_order.py:424 create`, `:499 write`, `:470 copy`, `:476 _unlink_if_cancelled` | `web.writes.ts` + `web.writes.purchase-order.ts` + `web.writes.order-unlink.ts` | Served through the generic engine (header values, `order_line` commands and the stored cancel-before-unlink guard); sequence generation, approval checks and line date-planning recomputation on copy are not ported |
| `purchase_order_line.py:446-449 write`, `:476-481 _unlink_except_purchase` | `web.writes.purchase-order.lines.ts:guardPurchaseLineCommand` | Parent `purchase.order.order_line` path only: normalized immutable display type and actual current-owner deletion guard; source-backed unit evidence with explicit batching/corruption limits, not direct line DML or end-to-end Odoo parity |
| `web/models.py:192 web_save` | `web.writes.webSave` | Served: creates when ids is empty, writes otherwise, then projects `web_read(specification)` in the same transaction |
| `web/models.py:2236 onchange` | `web.onchange.dispatchOnchange` | Served: Odoo-faithful `res.partner` recomputation of the five `@api.onchange` handlers and computed commercial fields; safe echo `{ value, warning: false }` on the other allow-listed models |
| `project_task.py:1182 create`, `:1288 write`, `:1485 unlink`, `:870 copy_data`, `:1005 copy` | `web.writes.ts` + `web.writes.project-task.ts` | Served through the generic engine (header values and `tag_ids` commands, stored stage/state defaults); recurrence creation, date_end/date_last_stage_update, sub-task computes, milestone propagation, timesheets, mail followers and ACLs are not ported |
| `web/models.py:281 web_save_multi` | - | Not served: 400 |
| `web/models.py:234 web_save_offline` | - | Not served: 400 |
| `stock_picking.py:674 create`, `:703 write`, `:754 unlink` | `web.writes.ts` + `web.writes.stock-picking.ts` | Served through the generic engine (header values and `move_line_ids` commands); operation-type sequence names, `_autoconfirm_picking`, move creation/sync, done/cancel guards and workflow buttons are not ported |
| `crm_lead.py:728 create`, `:760 write`, `:971 unlink`, `:954 copy_data`, `:562 _compute_won_status`, `:257 _check_won_validity` | `web.writes.ts` + `web.writes.crm-lead.ts` | Served through the generic engine (mapped header fields and `tag_ids` commands); stored-data defaults, won-stage forcing, probability CHECK and `won_status` recomputation are ported; see [CRM lead web write](crm-lead-web.md) for scored probability, conversion, partner computes, mail/activity and ACL limits |
| `account_move.py:194 line_ids`, `:1154 _compute_currency_id`, `:1210 _compute_amount`, `:4005 create`, `:4024 write`, `:4229 unlink`, `:3893 copy_data` | `web.writes.ts` + `web.writes.account-move.ts` + `web.writes.account-move.totals.ts` | Served through the generic engine (header values and `line_ids` commands 0-6, journal-derived defaults, stored related-field refresh and line/header totals); posting/state transitions, sequence generation, tax repartition, fiscal positions, cash rounding, payment-term sync and line duplication on copy are not ported |

The remaining entries (`web_resequence`) stay 400; `action_archive`,
`action_unarchive`, `copy` and `toggle_active` are served on writable models
by `web.orm.dispatch.ts`. A write method on a model without a write surface
is a 400 naming the model read-only; the served methods on `res.partner`,
`product.template`, `sale.order`, `purchase.order`, `stock.picking`,
`crm.lead`, `project.task` and `account.move` are create, write, unlink,
web_unlink, name_create, web_save, copy, action_archive, action_unarchive and
toggle_active.
`action_archive`/`action_unarchive`/`toggle_active` on `sale.order` and
`purchase.order` fail with a 400 naming the missing `active` field, matching
Odoo 20's assertion `No 'active' field on model <model>`
(`odoo/orm/models.py:5282-5297`); neither model has an `active` column in the
Prisma schema.

## Partner mapping

`web.writes.partner.ts` maps `res.partner` fields to the `Partner` table:
name, email, phone, street, street2, zip (postalCode), city, vat
(taxIdentifier), website, function (jobTitle), lang (language), tz (timezone),
color, type, active and is_company to their scalar columns, and country_id
(countryId), state_id (regionId), parent_id (parentId) and company_id
(companyId) to their foreign keys. `category_id` is declared in
`ModelWrites.many2many` as a relation over `PartnerCategoryMember`
(partnerId, categoryId) and `PartnerCategory`. The read surface in
`web.models.partner.ts` exposes `category_id` as a many2many list of ids,
projected from `Partner.categories -> PartnerCategoryMember ->
PartnerCategory` (Odoo 20: `odoo/addons/base/models/res_partner.py:343`,
`fields.Many2many('res.partner.category', column1='partner_id',
column2='category_id', string='Tags')`).
`child_ids` is declared in `ModelWrites.one2many` as a relation over `Partner`
(inverse `parentId`). The read surface in `web.models.partner.ts` exposes
`child_ids` as a list of numeric child ids, projected from
`Partner.children` (Odoo 20: `odoo/addons/base/models/res_partner.py:306`,
`fields.One2many('res.partner', 'parent_id', string='Related Contacts',
domain=[('active', '=', True)], context={'active_test': False})`).

## Product template mapping

`web.writes.product-template.ts` maps the `product.template` fields of
`web.models.product-template.ts` to the `ProductTemplate` table:
`default_code`, `barcode`, `active`, `list_price` (Prisma Decimal),
`type`, `sale_ok` and `purchase_ok` to their scalar columns, and
`categ_id` (`categId`), `uom_id` (`uomId`) and `company_id`
(`companyId`) to their foreign keys. `name` is a translated char written to
the JSON `name` column as `{ en_US: value }`, matching `resolveTranslatedText`
in `apps/api/src/common/translated-text.ts` and the `{"en_US": ...}` format
the read surface projects (Odoo 20: `product_template.py:63`,
`name = fields.Char('Name', index='trigram', required=True, translate=True)`).

Create defaults follow `addons/product/models/product_template.py`:
`type: 'consu'` (line 76), `list_price: 1` (line 112), `sale_ok: true`
(line 181), `purchase_ok: true` (line 182), `active: true` (line 198) and
`uom_id` from `_default_uom_id` / `default_get` (lines 29-43,
`self.env.ref('uom.product_uom_unit')`), resolved from the
`ExternalIdentifier` row `{ module: 'uom', name: 'product_uom_unit' }`.
`serviceTracking: 'no'` (line 92) and `baseUnitCount: 0` (lines 254-258,
`_compute_base_unit_count` at 743-747) fill Prisma's non-nullable columns
with Odoo's values. `name` is required on create (
`product_template.py:63`).

## Sale order mapping

`web.writes.sale-order.ts` maps the writable header fields of
`sale.order` (sale/models/sale_order.py) to the Prisma `SaleOrder` table:
`name`, `date_order`, `commitment_date`, `validity_date`,
`client_order_ref`, `origin`, `reference`, `note`, `locked`,
`require_signature`, `signed_by`, `signed_on` and `incoterm_location` to
their scalar columns, and `partner_id`, `partner_invoice_id`,
`partner_shipping_id`, `company_id`, `pricelist_id`, `user_id`, `team_id`,
`payment_term_id`, `fiscal_position_id` and `incoterm` to their foreign
keys. Date/datetime fields take Odoo's wire strings (`YYYY-MM-DD` and
`YYYY-MM-DD HH:MM:SS` in UTC) or false/null to clear an optional value, and
are validated against calendar rollover in `web.writes.dates.ts`.
Create fills Odoo's `state: 'draft'` (sale_order.py:88) and
`documentTaxMode: 'tax_excluded'` (sale_order.py:181, NOT NULL in the
SaleOrder table) defaults; those two columns are not writable.
Odoo's computed/readonly fields (`display_name`, `id`, `create_date`,
`state`, `invoice_status`, `amount_untaxed`, `amount_tax`,
`amount_total`, `currency_id`, `currency_rate`) reject explicit writes
with 400.

`order_line` is declared in `ModelWrites.one2many` with comodel
`SaleOrderLine`, inverse `orderId`, `onDeleteCascade: true` and
`afterCommands: syncSaleOrderTotals`. Odoo 20:
`sale_order.py:339` (`order_line = fields.One2many('sale.order.line',
'order_id', ..., copy=True, bypass_search_access=True)`) and
`sale_order_line.py:42-49` (`order_id = fields.Many2one('sale.order',
required=True, ondelete='cascade')`). The comodel's writable fields are the
minimal read descriptor in `web.models.sale-order-line.ts`: `name`,
`product_uom_qty`, `price_unit`, `discount`, `sequence`, `display_type`,
`order_id` and `product_id`. CREATE(0) fills the Prisma NOT NULL defaults
from Odoo's field defaults (`customerLead: 0`, `priceUnit: 0`,
`productUomQty: 1`, `discount: 0`, `sequence: 10`;
sale_order_line.py:50, 153-161, 220-238, 262-270). Because the inverse has
`ondelete='cascade'`, UNLINK(3), CLEAR(5) and SET(6) delete the comodel rows
instead of clearing the non-nullable `orderId`
(`fields_relational.py:1052-1060`). The read surface projects `order_line`
as a list of numeric line ids, matching `category_id` and `child_ids`.
`syncSaleOrderTotals` recomputes `price_subtotal`, `price_total` and
`price_tax` on every affected line and `amount_untaxed`, `amount_tax` and
`amount_total` on every affected order inside the parent transaction; see
[sale order behavior](sale-order.md) for the exact arithmetic and limits.
Parent deletion uses `beforeUnlink: assertSaleOrderUnlinkable`
(`web.writes.order-unlink.ts`), following Odoo 20's
`@api.ondelete` `_unlink_except_draft_or_cancel` (`sale_order.py:1490-1499`):
the transaction reads each target's stored `state` before `deleteMany` and
rejects the whole batch with 400 (`BadRequestException`, Odoo's
`"You can not delete a sent quotation or a confirmed sales order. You must first cancel it."`
plus ` (sale.order <id>)`) when any id is missing or its state is not `draft`
or `cancel`. Missing rows return 400 `"sale.order record <id> not found"`;
null/unknown stored state fails closed. Empty id lists stay a no-op and
duplicate ids do not falsely reject. Evidence: fake-delegate transactional
`callModel` specs in `web.writes.sale-order.unlink.spec.ts` over `unlink` and
`web_unlink`; no real-DB cascade or concurrency claim.

### Sales line safety (wave 94)

`guardCommand: guardSaleLineCommand` now guards the parent sales line path.
The pinned source permits subsection-to-section changes, uninvoiced down
payments, display deletions and the exact services/material analytic
exception; it is not purchase's blanket display-type immutability. Sales
reuses `nullableColumns` for product false/null normalization. The current
owning order, actual invoice links and analytic sidecar data are read in the
parent transaction for DELETE, cascade UNLINK, CLEAR and SET removals.
Retained/added SET rows are not deletion targets.

Only `kwargs.context.from_services_and_material` is normalized with Python
JSON truthiness and passed explicitly through the dispatcher, create/write/
web_save engine and one2many guard seam. No uid, groups, stored state or field
authority enters that context; session authorization stays separate. Other
guards and relation semantics are unchanged. Direct sales line DML and
invoice/down-payment/analytic authority remain unavailable to requests.

The canonical [sales line ledger](sale-order.md#sales-line-safety-wave-94)
records exact source predicates, false/null numeric normalization, stricter
corruption handling, red/green counts and immediate-versus-deferred command
ordering gaps. Permanent new callModel cases: **368 pass / 0 fail / 671 expects
across 6 files**; focused cross-path regressions: **770 pass / 0 fail / 1657
expects across 29 files**. These use transactional doubles, including nested
relation projections, not a real database or HTTP server. Separate coordinator
checks passed **692/692 PostgreSQL cases**, **692/692 HTTP-suite cases** and
**56/56 revoked-cookie probes**. The same four database regressions changed
from **0/4 before** to **4/4 after**. Four dispatcher variants, real invoice and
analytic sidecar queries, context propagation/isolation, anonymous forged uid,
old/new totals and late rollback were exercised. The HTTP suite includes one
database-only sentinel assertion; 757 actual dispatcher requests include two
deliberately induced late-FK 500 responses with verified rollback. All captured
fixtures, 14 sessions and 14 owned API processes were cleaned up, with port
3000 clear. See the canonical ledger for exact counts and limits; no browser,
live-Odoo, full ACL/company/concurrency or workflow parity is claimed.

### Locked sales line writes (wave 95)

The [canonical locked-write ledger](sale-order.md#locked-sales-line-writes-wave-95)
records `sale_order_line.py:1910-1957`: protected-field presence on current
locked owners, stored-down-payment name-only exemption, SQL-null booleans,
display-type error precedence and stricter corrupt-data checks. UPDATE(1),
LINK(4) and SET(6) cannot bypass protected inverse writes. The small optional
`resolveLinkIds` seam runs at each actual inverse-write parent visit; only
sales uses it. Retained LINK is omitted as source proves, while ordinary
retained SET is a protected write. Other relation policies, immediate tuple
order and selected-parent visits remain unchanged.

Odoo defers LINK to the last parent and conditionally turns SET into LINK
after CREATE/LINK; this executor does neither. The canonical ledger gives
exact multi-parent, retained-id and tuple-order differences. Deletion keeps
Wave 94's predicate; destination locks do not create a blanket move ban.
Existing header lock writes are not a lock/unlock authorization workflow.
Initial permanent callModel evidence: **134 pass / 115 behavioral fail**, then
**249/249 green** on the same cases; expanded sales coverage passes **670/670**.
Those permanent tests use unit doubles. Separate coordinator-owned Wave 95
PostgreSQL/HTTP checks are complete in the
[canonical runtime evidence](sale-order.md#independent-verification-after-the-correction-2026-12-30);
Wave 94's completed checks above are unchanged.

### Inverse UPDATE affected-parent correction (wave 95 follow-up)

**Fixed, unit- and independently runtime-verified pre-existing gap** reproduced on original Wave 95 commit
`926737a35d82397a6bba2634463218fbc79d6398`: the shared one2many executor
previously seeded affected parents from selected ids and read old owners before
each referenced command. UPDATE(1) could write an inverse to an unselected
destination without adding it. The owner changed, but destination totals stayed
stale; a later command could incidentally collect that owner and hide the gap.
This was not introduced by the Wave 95 lock guard.

`applyOne2ManyCommands` now reads the actual stored owner after a successful
UPDATE whose converted/resolved data contains the inverse column. It adds that
owner to the existing transaction-local set before the next command. Selected,
old, intermediate and final owners reach `afterCommands` in the same transaction;
no post-commit compute, totals arithmetic, ownership rule or guard changes.

The consumer sweep covers `syncSaleOrderTotals`, `syncPurchaseOrderTotals` and
`syncAccountMoveState`. Sales and purchase expose writable `order_id` and have
direct external-destination regressions. Accounting's `move_id` remains readonly
in command values: no new UPDATE transfer API is claimed or added. Its existing
LINK/SET affected-parent behavior, UPDATE amount intent, stored related-field
overrides and posted-old-owner protection remain covered. Partner noncascade
UNLINK/CLEAR semantics remain unchanged; it has no `afterCommands` totals hook.

Permanent evidence uses real `callModel` write and web_save dispatch with existing
transactional doubles. Before the production fix,
`web.writes.relations.{destinations,account-parents}.spec.ts` ran **64 pass /
36 behavioral fail / 332 expects across 100 tests**: 32 stale destination-total
assertions and four missing destination-compute rejections. The identical cases
then ran **100 pass / 0 fail / 480 expects**. Preliminary invalid-input fixture
attempts are excluded from these red counts. Expanded permanent evidence adds
intermediate checkpoints and `web.writes.relations.partner-parents.spec.ts`:
**108 pass / 0 fail / 496 expects across three files**.

Coverage includes source-only, mixed, destination-selected and unrelated-selected
ids; numeric and many2one-pair inverse conversion; A->B->C in one list and across
calls; unchanged/omitted inverses; source/intermediate/final totals; purchase
company-currency totals; late current-owner guards; newly included destination
compute failure after source recomputation; header/line/totals rollback; accounting
late injected FK failure and posted-owner immutability; partner noncascade moves.
The FK error is an injected transactional-double failure, not real constraint
proof. No corrupt database fixture or weakened constraint is used.

Immediate tuple/parent order, Wave 94 down-payment/analytic/display-type exceptions,
Wave 95 current-owner locks and retained LINK no-op versus ordinary retained SET
writes are preserved. Odoo's deferred batching differences documented below and
in the sales/purchase ledgers remain; this is not a batching rewrite or live-Odoo
differential proof. The source reference remains clean at
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`. Independent Wave 95 PostgreSQL/HTTP
verification is complete on corrected integration code, with exact red/green
probes, matrix coverage, transport counts, captured cleanup and limits in the
[canonical runtime evidence](sale-order.md#independent-verification-after-the-correction-2026-12-30).
Completed Wave 94 evidence is unchanged. Unit doubles alone do not prove
database constraints, isolation, HTTP behavior or concurrency.

Correction gates ran in the required order with exit **0** for each: `bun fmt`,
root `bun run lint`, root `bun run check`, API `bun run test`, web `bun run test`,
root `bun run format:check`. Root check completed **628/628 tasks**, 627 cached,
with a fresh API check over **2,396 files**. API: **1779 pass / 0 fail / 3824
expects across 134 files**. Web: **89 pass / 0 fail / 1043 expects across 12
files**. Focused sales/purchase/accounting/partner affected-parent and existing
safety sweep: **1153 pass / 0 fail / 2605 expects across 35 files**. The first
ordered attempt stopped at check (exit 1) on three test-only readonly-array
matcher type errors; after correction the full ordered sequence above passed.
That type failure is not included in behavioral red counts. A non-fatal remote
cache 402 is not remote-cache availability proof. Frozen dependency installation
and ignored client generation used the existing script with inert generation-only
URLs, without a database operation; no generated/package/lockfile change is
included. All touched source/test files remain below 300 formatted lines.

## Purchase order mapping

`web.writes.purchase-order.ts` maps the writable header fields of
`purchase.order` (purchase/models/purchase_order.py) to the Prisma
`PurchaseOrder` table: `name`, `priority`, `partner_ref`,
`date_order`, `date_planned`, `origin`, `note` and `locked` to their
scalar columns, and `partner_id`, `company_id`, `currency_id` and
`user_id` to their foreign keys. Date/datetime fields take Odoo's wire
strings (`YYYY-MM-DD HH:MM:SS` in UTC) or false/null to clear an optional
value, validated in `web.writes.dates.ts`. Create fills Odoo's
`priority: '0'` (purchase_order.py:82), `state: 'draft'` (:114),
`invoice_status: 'no'` (:135), `locked: false` (:118) and
`documentTaxMode: 'tax_excluded'` (:543-551, NOT NULL in the PurchaseOrder
table with no company tax-mode column to derive from); `state`,
`invoice_status`, `date_approve`, `amount_untaxed`, `amount_tax`,
`amount_total`, `currency_id` (on write) and the other computed/readonly
header fields reject explicit writes with 400. `date_planned` is accepted as
an explicit write, but Odoo's `_compute_date_planned` from the earliest line
date (purchase_order.py:260-269) is not ported.

`order_line` is declared in `ModelWrites.one2many` with comodel
`PurchaseOrderLine`, inverse `orderId`, `onDeleteCascade: true` and
`afterCommands: syncPurchaseOrderTotals`, plus the wave 93
`guardCommand: guardPurchaseLineCommand`. Odoo 20:
`purchase_order.py:121` (`order_line = fields.One2many(
'purchase.order.line', 'order_id', string='Order Lines', copy=True)`) and
`purchase_order_line.py:66` (`order_id = fields.Many2one('purchase.order',
required=True, ondelete='cascade')`). The comodel's writable fields are the
minimal read descriptor in `web.models.purchase-order-line.ts`: `name`,
`product_qty`, `price_unit`, `discount`, `sequence`, `display_type`,
`order_id` and `product_id`. `product_qty` and `price_unit` are
required on CREATE(0), as in Odoo (`purchase_order_line.py:28, 52`).
CREATE(0) fills the Prisma NOT NULL defaults `priceUnit: 0`,
`productQty: 0`, `discount: 0` and `sequence: 10`
(purchase_order_line.py:27, 34). Because the inverse has
`ondelete='cascade'`, UNLINK(3), CLEAR(5) and SET(6) delete the line rows
instead of clearing the non-nullable `orderId`
(`fields_relational.py:1052-1060`). The read surface projects `order_line`
as a list of numeric line ids.
`syncPurchaseOrderTotals` recomputes `price_subtotal`, `price_total` and
`price_tax` on every affected line and `amount_untaxed`, `amount_tax`,
`amount_total` and `amount_total_cc` on every affected order inside the
parent transaction; see [purchase order behavior](purchase-order.md) for the
exact arithmetic and limits.
Parent deletion uses `beforeUnlink: assertPurchaseOrderUnlinkable`
(`web.writes.order-unlink.ts`), following Odoo 20's
`@api.ondelete` `_unlink_if_cancelled` (`purchase_order.py:475-479`):
the transaction reads each target's stored `state` before `deleteMany` and
rejects the whole batch with 400 (`BadRequestException`, Odoo's
`"In order to delete a purchase order, you must cancel it first."` plus
` (purchase.order <id>)`) when any id is missing or its state is not `cancel`
(`draft`, `sent`, `to approve` and `purchase` are refused). Missing rows return
400 `"purchase.order record <id> not found"`; null/unknown stored state fails
closed. Empty id lists stay a no-op and duplicate ids do not falsely reject.
Create still defaults to `draft` and no cancellation workflow is exposed, so
valid deletion requires a stored cancelled fixture. Evidence: fake-delegate
transactional `callModel` specs in `web.writes.purchase-order.unlink.spec.ts`
over `unlink` and `web_unlink`; no real-DB cascade or concurrency claim.

### Purchase line safety (wave 93)

The narrow guard runs before each command inside the existing interactive
transaction. DELETE(2), cascade UNLINK(3), CLEAR(5) and the removal side of
SET(6) read the actual deletion rows and their stored owning-order states.
Non-display lines currently owned by a `purchase` order reject the entire
operation with 400; the three display types remain deletable, as do normal
lines in draft/sent/to approve/cancel. Explicit foreign-owner ids use their
actual owners; retained/added SET lines are not deletion targets. No old-parent
lock or blanket reparenting ban is added. UPDATE(1) rejects a true
`display_type` change in every state and permits normalized same-type writes.
Purchase line `displayType` opts into non-translated scalar-selection
false/null normalization through `RelationTargetWrites.nullableColumns`;
sales reuses that opt-in in wave 94. Other fields retain their validation.

Missing/invalid deletion-target or owner data fails closed as **stricter
validation**, not proven Odoo behavior. Earlier header/line changes, creates,
moves and allowed deletions roll back on rejection. The guard reads current
transaction state after earlier commands; the generic executor still differs
from Odoo's deferred `One2many.write_batch`. In particular LINK then DELETE,
DELETE then owner UPDATE, and CREATE/LINK before CLEAR/SET can produce
different outcomes. See the canonical [purchase line safety evidence and
ordering limits](purchase-order.md#purchase-line-safety-wave-93) for the pinned
source, exact outcomes and permanent red/green counts. Focused transactional
unit coverage: **280 pass / 0 fail / 610 expects across 9 files**. Independent
coordinator checks then passed **361/361 PostgreSQL cases**, **367/367 HTTP-suite
cases** and **24/24 post-logout write probes**. The HTTP suite includes four
database-only assertions; all four real dispatcher variants are covered. See
the canonical purchase ledger for exact request counts, captured-id cleanup,
the unchanged 201 success / late-FK 500 limits, fresh API typecheck and
integrated gates. These are not browser or live-Odoo differential results.
Direct line DML, state workflows, full ACL/company policy
and concurrency remain out of scope.

## Stock picking mapping

`web.writes.stock-picking.ts` maps the writable header fields of
`stock.picking` (`stock/models/stock_picking.py`) to the Prisma `StockPicking`
table: `name`, `origin`, `note`, `move_type`, `priority`, `scheduled_date`,
`date_deadline`, `date_done` and `is_locked` to their scalar columns, and
`partner_id`, `company_id`, `user_id`, `picking_type_id`, `location_id`,
`location_dest_id` and `backorder_id` to their foreign keys. `display_name`
and the stored computed `state` are read-only and reject explicit writes with
400; `scheduled_date`, `date_deadline`, `date_done` and `date` take Odoo's
UTC wire strings or false/null, validated by `web.writes.dates.ts`.
Odoo 20's `picking_type_id`, `location_id`, `location_dest_id` and `move_type`
are required (`stock_picking.py:50-53, 88-102`); only `picking_type_id` is
required from the client, and `pickingDefaultValues` derives the other three
plus `company_id` from the `StockPickingType` row inside the write transaction
(`stock_picking.py:113, 228-230, 525-553`; `stock_picking_type.py:60-65, 190,
218`). When that operation type row is absent, `create` returns 400 naming the
missing reference instead of inventing an id, and `default_get` returns false
for those fields. Static defaults follow Odoo: `priority: '0'`
(`stock_picking.py:71`), `is_locked: true` (`:137`), `show_return: true`
(`:192`).

Odoo 20 has no `move_ids_without_package` or `move_line_ids_without_package`
fields: `stock_picking.py:96` defines `move_ids = fields.One2many('stock.move',
'picking_id', ..., domain=[('is_scrap', '=', False)])` and
`stock_picking.py:121` defines `move_line_ids = fields.One2many(
'stock.move.line', 'picking_id', 'Operations')`. The rewrite exposes the
latter as `move_line_ids`, backed by the exact stored Prisma relation
`StockPicking.moveLines -> StockMoveLine` through the nullable `pickingId`
(`packages/pkg-db/prisma/models/stock_movement.prisma`); `move_ids` is not
exposed. `ModelWrites.one2many.move_line_ids` uses comodel `stockMoveLine`,
inverse `pickingId` and no `onDeleteCascade` (matching the nullable FK):
UNLINK(3), CLEAR(5) and SET(6) null the inverse instead of deleting lines
(`fields_relational.py:1052-1060`). `stockMoveLineFields` is the minimal
comodel field map shared with the read descriptor
`web.models.stock-move-line.ts`; command CREATE(0)/UPDATE(1) values may set
the mapped scalar/many2one columns, cannot clear the four NOT NULL columns
(`company_id`, `uom_id`, `location_id`, `location_dest_id`) with false/null,
and cannot write computed `state`. CREATE(0) derives those NOT NULL columns
from the parent picking and the product's template UoM (or the
`uom.product_uom_unit` external identifier), returning 400 when a reference
is missing. `pickingModel.load` projects `move_line_ids` as a list of numeric
line ids, matching the other x2many read projections.

## Project task mapping

`web.writes.project-task.ts` maps the writable fields of `project.task`
(addons/project/models/project_task.py) to the Prisma `ProjectTask` table:
`name`, `description`, `active`, `priority`, `state`, `date_deadline`,
`allocated_hours`, `color` and `sequence` to their scalar columns, and
`stage_id`, `project_id`, `partner_id`, `parent_id`, `milestone_id` and
`company_id` to their foreign keys. `state` carries Odoo's six selection values
(`01_in_progress`, `02_changes_requested`, `03_approved`, `1_done`,
`1_canceled`, `04_waiting_normal`; `project_task.py:167-175`, `CLOSED_STATES`
at `:83-85`). `date_assign` and `date_last_stage_update` are marked readonly in
the descriptor (`project_task.py:183, 193`), and `create_date`/`write_date`
remain readonly as before.

Create fills Odoo's `active: true` (:151), `priority: '0'` (:154-160),
`sequence: 10` (:161) and `state: '01_in_progress'` (:167). `defaultValues`
derives only stored-data-backed defaults: when `project_id` is set and
`stage_id` is not, the default stage is the first `project.task.type` linked to
that project in `ProjectTaskTypeLink` ordered by `fold, sequence, id`
(`project_project.py:1178-1185`, `_get_default_task_stage`); `company_id`
defaults to the project's `companyId` (`project_task.py:1228-1231`,
`_default_company_id` + `create`); and when the effective stage's
`ProjectTaskType.fold` is true, `state` becomes `'1_done'` (Odoo's closed
state for folded stages, `project_task.py:83-85`). No stage id is invented when
the project has no linked stages, and no explicit `state` is overridden. On
`write`, moving to a folded stage derives `state: '1_done'` unless the caller
provided `state` explicitly. `default_get` returns the mapped static defaults
without DB-derived ids.

`tag_ids` is declared in `ModelWrites.many2many` over the
`ProjectTagsProjectTask` join table (`project_task_id` -> `projectTaskId`,
`project_tags_id` -> `projectTagsId`), with comodel `ProjectTags`
(`project.tags`, `project_tags.py`). Its CREATE(0)/UPDATE(1) values accept
`name` (required, translated, stored as `{ en_US: value }` in the Json column),
`color` and `id`, plus `display_name` and `task_ids` in field metadata for
`fields_get` (x2many values inside commands are rejected). The read surface in
`web.models.project.ts` projects `tag_ids` as a list of numeric tag ids
(`project_task.py:165`, `fields.Many2many('project.tags', string='Tags')`;
Odoo's implicit relation table `project_tags_project_task_rel`).
## CRM lead mapping

`web.writes.crm-lead.ts` maps the `crm.lead` fields of
`web.models.crm-lead.ts` to the Prisma `CrmLead` table: `name`, `active`,
`description`, `contact_name`, `partner_name`, `email_from`, `phone`, `city`,
`expected_revenue`, `probability`, `date_deadline`, `color`, `type` and
`priority` to their scalar columns, and `state_id`, `country_id`,
`partner_id`, `company_id`, `user_id`, `stage_id`, `team_id`,
`lost_reason_id`, `campaign_id`, `medium_id` and `source_id` to their foreign
keys. `tag_ids` is declared in `ModelWrites.many2many` over `CrmLeadTag`
(`leadId`, `tagId`) with `CrmTag` as the comodel; its translated `name` uses
`RelationTargetWrites.translatedColumns` so CREATE(0)/UPDATE(1) write
`{ en_US: value }`. The read surface in `web.models.crm-lead.ts` projects
`tag_ids` as a list of numeric tag ids.

Static defaults follow Odoo (`active: true`, `priority: '0'`, `color: 0`,
`expected_revenue: 0`, `automated_probability: 0`, `date_closed: null`;
`crm_lead.py:125, 130-132, 141, 143, 155, 221`). `crmLeadDefaultValues`
derives `user_id` from the session user (`crm_lead.py:107-110`), `type` from
`crm.group_use_lead` membership (`:126-129`), and on create the first visible
non-folded `CrmStage` ordered by `sequence, id` with `CrmStageCrmTeam`
visibility (`:339-343, 1001-1025`; `crm_stage.py:86-103`). No id is invented
when the corresponding stored row is absent. `beforeWrite`,
`afterCreate` and `afterWrite` apply the stage/probability/state decisions
that are directly derivable from stored `CrmStage.isWon` and explicit values,
using the pure ports of `@odoo/addon-crm`; the documented limits are in
[CRM lead web write](crm-lead-web.md).

## Account move mapping

`web.writes.account-move.ts` maps the writable header fields of `account.move`
(`addons/account/models/account_move.py` at `67611077d3ee`) to the Prisma
`AccountMove` table: `name`, `ref`, `date`, `move_type`, `invoice_date`,
`invoice_date_due` and `state` to their scalar columns, and `journal_id`,
`company_id`, `currency_id`, `partner_id`, `commercial_partner_id`,
`invoice_payment_term_id` and `invoice_user_id` to their foreign keys. Odoo's
`date`, `move_type`, `journal_id` and `currency_id` are required
(`account_move.py:131, 151, 169, 538`); create requires `date`, `move_type`
and `journal_id` from the client, and derives `currency_id` and `company_id`
from the stored `AccountJournal` row only (`_compute_currency_id`
`:1154-1164`, `_compute_company_id` `:934-943`). A journal change on write
uses the same derivation. Explicit `company_id` or `currency_id` that
disagrees with the journal-derived value returns 400 rather than storing
contradictory values; when the journal row or its currency is absent, create
and write return 400 naming the missing reference instead of inventing an id.
`default_get` tolerates missing references. Static defaults satisfy the other
NOT NULL columns: `state: 'draft'` (`:138-148`), `auto_post: 'no'`
(`:296-307`) and `review_state: 'no_review'` (`:319-325`); `auto_post` and
`review_state` are not exposed as writable fields. `state` is readonly
(`account_move.py:142`) and any explicit `state` write or create returns 400.
Odoo 20 `account.move` has no `active` field, so `action_archive`,
`action_unarchive` and `toggle_active` fail with 400 naming the missing field
(`odoo/orm/models.py:5282-5297`).

`line_ids = fields.One2many('account.move.line', 'move_id', ..., copy=True)`
(`account_move.py:194`) is served by `ModelWrites.one2many.line_ids` over
`AccountMoveLine.moveId` (Prisma `onDelete: Cascade`; Odoo
`account_move_line.py:43-54` `required=True, ondelete="cascade"`). Commands
0-6 run sequentially in the parent create/write transaction, and CLEAR(5),
UNLINK(3) and SET(6) delete comodel rows via `onDeleteCascade: true`. The
read surface in `web.models.account-move.ts` projects `line_ids` as a sorted
list of numeric line ids. The relation engine records the old inverse-FK
parent of every referenced comodel row before each command and passes the
union of written and old parent ids to `afterCommands`, so both sides of a
link/set/unlink/delete/update reparenting refresh their stored totals.

`account.move.line` has no direct generic write surface: it is the minimal
comodel command target `accountMoveLineTarget` in
`web.writes.account-move-line.ts`, sharing its `FieldMap` with the read
descriptor in `web.models.account-move-line.ts`. CREATE(0)/UPDATE(1) validate
`name`, `date`, `ref`, `date_maturity`, `sequence`, `display_type`,
`debit`, `credit`, `balance`, `amount_currency`, `account_id` and
`partner_id` against Odoo field metadata, reject non-finite amounts and
invalid `YYYY-MM-DD` dates, and refuse to clear the NOT NULL `currencyId`
and `displayType` columns. Ambiguous amount combinations (both `debit` and
`credit` nonzero, or `balance` disagreeing with `debit - credit`), negative
`debit`/`credit` (storno is not served), and nonzero amounts on note/section
lines return 400. `resolveLineCommandAmounts`
(`web.writes.account-move.line-amounts.ts`) records the command's amount
intent using `_inverse_debit`/`_inverse_credit`
(`account_move_line.py:1800-1814`): an explicit `balance` or nonzero
`debit`/`credit` clears the opposite side and writes canonical
`debit`/`credit`/`balance`, while `debit: 0` or `credit: 0` preserves the
other stored side. Later stored-compute sync never overwrites that intent with
a previous nonzero balance. Opposite-side reads from stored rows use
`storedAmountNumber` (the same `Number(value)` pattern as
`syncAccountMoveAmounts`), so Prisma `runtime.Decimal` objects and numeric
strings normalize correctly while raw wire values stay strict finite numbers
and malformed stored amounts fail closed with 400. CREATE(0) derives the stored parent-related
fields (`currencyId`, `date`, `journalId`, `companyId`,
`companyCurrencyId`, `moveName`, `parentState`, `invoiceDate`, `ref`) from
the parent `AccountMove` row (`account_move_line.py:48-98, 643-651`) inside
the transaction, returning 400 if the parent move or its currency is missing.
`move_id`, `currency_id`, `display_type`, related readonly parent fields and
computed residual fields cannot be written by command values.

`refreshAccountMoveLineRelated`
(`web.writes.account-move.related.ts`) refreshes those stored related columns
on existing lines after header edits and after reparenting, using the stored
parent move and its company currency; a missing parent move or a parent
without `currency_id` fails closed with 400 and rolls back. Explicit command
`date`/`ref` overrides win only when the header does not set the same field
in the same call; setting both is an unsupported combination rejected with
400. Header `name` propagates to `move_name`.

`syncAccountMoveAmounts` (`web.writes.account-move.totals.ts`) runs in the same
transaction after header create/write and after every `line_ids` command list:
- Line consistency follows `_compute_balance` / `_compute_debit_credit` and
  `_inverse_debit` / `_inverse_credit` (`account_move_line.py:841-860,
  1800-1810`): a nonzero `balance` makes `debit = max(balance, 0)` and
  `credit = max(-balance, 0)`; otherwise `debit - credit` supplies `balance`
  and the two sides are canonicalized. Section/subsection/note lines carry
  zero balance/debit/credit. `amount_currency` is never recomputed because no
  currency rate is derived.
- Header `amount_untaxed`, `amount_tax` and `amount_total` follow
  `_compute_amount` / `_compute_direction_sign` (`account_move.py:1196-1203,
  1210-1273`): invoice-like move types split `amount_currency` by
  `display_type` and apply `direction_sign` (`entry`, `in_invoice`,
  `out_refund`, `in_receipt` are +1, others -1); non-invoice entries sum
  `amount_currency` of debit lines only and leave untaxed/tax at zero.
  `amount_residual` is recomputed only for posted invoice-like moves from
  stored payment-term `amount_residual_currency` (`-sign * sum`), and is set
  to zero for non-invoice entries. Draft/cancel invoice residuals keep their
  stored value.

ADR 0016 immutability is enforced by `web.writes.account-move.guards.ts`
through the public `checkMoveEdit` policy of `@odoo/addon-account`
(`packages/addon-account/lib/posting-state.ts`): any non-empty `write` or
`web_save` on a posted or cancelled move returns 400
(`posted_move_immutable` / `cancelled_move_immutable`), as do `unlink` and
`web_unlink`; an empty write stays a no-op. Every `line_ids` command checks
the OLD parent state of the referenced lines, so UPDATE(1), DELETE(2),
UNLINK(3), LINK(4) and SET(6) cannot mutate, delete or reparent a line whose
old move is posted or cancelled even when the requested new parent is a draft.
Missing moves or lines fail closed with 400.

Exact limits: no tax repartition, `tax_totals`, fiscal position, cash rounding,
`rounding` line classification (a `rounding` line with a repartition is
treated as untaxed here), currency rate / `amount_currency` recomputation,
payment-term line synchronization, reconciliation, sequence generation,
`amount_*_signed` companion columns, storno accounting, or state transitions.
`copy` duplicates writable scalar/many2one header fields and recomputes zero
totals; it does not duplicate `line_ids` like Odoo's `copy_data`
(`:3893-3910`), and `name_create` fails 400 on the required header fields.
`onchange` stays the generic safe echo (`{ value, warning: false }`), not
Odoo's account.move onchange handlers.
The frontend `WRITABLE_MODELS` list in `apps/web/src/core/network/routes.ts`
includes `account.move`, routing its supported write methods to the guarded
rewrite dispatcher. Direct `account.move.line` writes remain unsupported.
Routing tests cover the six supported create/write/save/copy/delete methods
and the direct-line rejection. The HTTP dispatcher session-propagation gap is
closed (wave 90): `@Authenticate({ optional: true })` on the four call_kw /
call_button handlers passes the real session user into `callModel` and
`authorizeWriteAccess`, while anonymous writes still answer 403. See the
reproduction, HTTP regression and remaining limits in
[Web session and login/logout](web-session.md), and the database smoke evidence
and limits in [Account move behavior](account-move.md).

## Coordinator PostgreSQL and HTTP smoke (wave 91)

On 2026-12-30, the coordinator ran the same 42-case harness against the
migrated local Docker PostgreSQL database with real Prisma delegates and
`callModel`. On the pre-wave-91 tree, 18 cases passed and 24 failed because
protected, null-state or mixed existing/missing batches were deleted. After
the guards were integrated, all 42 cases passed:

- Every declared sale/purchase state through both `unlink` and `web_unlink`.
- Allowed parent deletion cascades its own lines and leaves an unrelated
  captured order and its lines unchanged.
- Protected and mixed allowed/protected batches leave all parents and lines
  unchanged; null stored state and mixed existing/missing batches fail closed.
- Duplicate valid ids, empty no-op lists and anonymous-write refusal.

A second 42-case run used the actual API after a real local login, rotating
across body and URL forms of both call_kw and call_button. All 42 passed:
successful deletion/no-op requests returned 201, state/missing-record
rejections returned 400, and anonymous requests returned 403 despite a forged
context uid. The QA session was revoked afterward. The harness removed only
its captured orders, verified that their lines were gone, and left the
pre-existing company/currency/partner rows unchanged. The verification API
was stopped afterward.

Fixtures used direct database writes to arrange stored order states, not an
implemented confirm/cancel workflow. Unknown states are covered by the
fake-delegate specs, not this database run. This is real-database and HTTP
smoke evidence, not an Odoo differential, browser-flow check or concurrency
proof; concurrent state changes and line-level restrictions remain gaps.

## Verified against Odoo 20
- Purchase line display-type immutability and current-owner deletion checks
  through the parent command path now have source-backed `callModel` unit
  regressions over write/web_save. See [wave 93 scope, evidence and known
  command-ordering differences](purchase-order.md#purchase-line-safety-wave-93).
- Source-backed parent deletion guards on `sale.order` (`sale_order.py:1490-1499`)
  and `purchase.order` (`purchase_order.py:475-479`) run inside the generic
  unlink transaction before `deleteMany`. Evidence: unit/fake-delegate
  transactional `callModel` specs (`web.writes.sale-order.unlink.spec.ts`,
  `web.writes.purchase-order.unlink.spec.ts`) covering every declared state
  through `unlink` and `web_unlink`, mixed batches, missing/null/unknown
  state or id, duplicate and empty id lists, and untouched parents/lines on
  rejection; not a real-PostgreSQL cascade, HTTP integration or concurrency
  proof.
- Values are validated before any SQL: an unknown field, a field that is not
  writable, a wrong scalar type (char/text string, boolean boolean, integer
  integer, float/monetary finite number, selection one of its values) or a bad
  many2one (false/null clears, a number id or `[id, name]` sets, anything else
  fails) is a 400, never a silent drop. Required fields (field metadata
  `required`, e.g. `product.template.name`) must be present on create.
  Unsupported x2many commands and fields without relation metadata are
  explicit 400s (see below).
- Access follows the session access flags: a missing session or the public
  user is a 403 (`'write access requires an authenticated session'`); a
  `policy: 'admin'` model also needs `is_admin` and a `policy: 'system'` model
  needs `is_system` (`session.access.ts`, `web.writes.policy.ts`). Verified over
  real HTTP through `callModel` in `web.controller.http.spec.ts` (wave 90)
- `afterCreate`/`afterWrite` maintain the stored columns the read surface
  projects: `completeName` (the parent's complete name + ' / ' + name, else
  name) and `commercialPartnerId` (the parent's commercial partner, else the
  record id). The hooks run in the write's transaction, and `web_save` reads
  its result from that same transaction.
- `name_create` returns the `display_name` the read surface computes, not the
  raw name.
- `product.template` create resolves the reference UoM inside the write
  transaction and writes the Odoo field defaults above; `default_get` returns
  those static defaults plus the resolved `uom_id`, or `uom_id: false` when
  the reference UoM is absent (no invented id). `onchange` returns the
  sanitized Odoo-shaped values (plain `name` string, numeric `list_price`)
  with `warning: false`. `copy` duplicates the resolved writable columns and
  wraps the copied name as `{ en_US: ... }`.
- `res.partner.category_id` accepts Odoo's 3-element command tuples
  (`odoo/orm/commands.py:Command`): `0` create one `res.partner.category`
  and link it, `1` update the comodel record, `2` delete the comodel record
  and remove its relation, `3` unlink the relation, `4` link an existing
  category, `5` clear all relations, `6` replace all relations with the given
  ids. Validation uses `web.x2many.ts` and the comodel field map, rejects
  malformed tuples, bad ids, unknown fields/values and missing related ids with
  400, and runs all commands in the same interactive transaction as the parent
  create/write (`web.writes.ts:inTransaction`). `create`, `write` and
  `web_save` share this path; `web_save` projects `category_id` from that
  same transaction. Commands on `write` apply to every target partner id,
  matching `Many2many.write_batch` in
  `odoo/orm/fields_relational.py:1456-1585`.
- `fields_get` describes `category_id` as
  `{type: 'many2many', string: 'Tags', relation: 'res.partner.category'}`
  and `child_ids` as
  `{type: 'one2many', string: 'Related Contacts', relation: 'res.partner'}`;
  reads project lists of numeric ids, the same convention as the other
  x2many fields in `apps/api/src/web/web.models.*.ts`.
- `res.partner.child_ids` accepts Odoo's command tuples
  (`odoo/orm/commands.py:Command` and
  `odoo/orm/fields_relational.py:1029-1118, One2many.write_batch`):
  `0` creates a child with the inverse `parent_id` set to the parent (overriding
  any `parent_id` in the command values, as in `fields_relational.py:1088`) and
  comodel defaults; `1` updates the child's mapped fields; `2` deletes the child
  row; `3` clears the inverse FK (Odoo's `unlink` at lines 1056-1060, since
  `parent_id` has `ondelete: set null`); `4` sets the inverse FK to the parent;
  `5` clears the inverse FK of all current children; `6` links the listed ids
  and clears the inverse FK of current children not in the list
  (`fields_relational.py:1111-1116`). Malformed tuples, unknown comodel fields,
  bad value types and unknown related ids are 400s; validation precedes all SQL
  and unknown ids are checked inside the transaction, so failures roll back the
  parent and earlier commands. `create`, `write` and `web_save` share this
  path; `web_save` projects `child_ids` from that same transaction. CREATE(0)
  creates one child per target parent id, and LINK/SET on a multi-id `write`
  end with the inverse FK on the last parent id, matching Odoo's `recs[-1]`
  (`fields_relational.py:1098, 1116`).

- `res.partner` onchange honors the webclient's `[ids, values, field_names, fields_spec]` args
  and `kwargs.context`, with `first_call = not field_names` (`addons/web/models/models.py:2236-2415`).
  An unknown `field_names` entry returns `{}` (line 2262). The result is
  `{ value, warning: false }`: Odoo returns only `value` and an optional
  `warning` dictionary (no `domain` key in Odoo 20; domains are evaluated
  client-side), so no domain changes are produced. Values are diffed against a
  snapshot taken with changed fields cleared, then recomputed with the changed
  values applied, and only requested fields (`fields_spec`) that changed are
  returned; on `first_call` all requested simple fields are returned (forced
  diff, line 2403). Recursive onchange passes follow `snapshot0.has_changed`
  (lines 2389-2400).
- `onchange_parent_id` (`res_partner.py:628-641`) copies all six
  `ADDRESS_FIELDS` (`street`, `street2`, `zip`, `city`, `state_id`,
  `country_id`, line 46) from the parent's stored row when at least one is set
  (`_get_address_values`, lines 713-719) and `(self._origin.type or self.type) == 'contact'`.
  `_onchange_company_id` (`res_partner.py:653-656`) mirrors the parent's
  `company_id.id` on both `parent_id` and `company_id` changes;
  `_onchange_country_id` (lines 643-646) clears `state_id` when its country
  differs; `_onchange_state` (lines 648-651) aligns `country_id` with the
  state's country (read from `CountryRegion.countryId`); `_onchange_vat`
  (lines 1405-1407) calls `_check_vat(validation=False)` using the commercial
  partner's country and `_run_vat_checks`/`_format_vat_number`
  (lines 1421-1507, 1575-1582), with `EU`/`EU_PREFIX` membership read from
  `CountryGroup`/`CountryGroupMember`/`Country`. None of the five handlers
  changes `child_ids` or emits a warning.
- The computed fields `commercial_partner_id` (`res_partner.py:603-608`) and
  `is_company` (`res_partner.py:955-961`) are recomputed from the parent chain
  and `has_vat` (lines 942-945) and returned when they change, matching Odoo's
  `record.modified` recomputation in `onchange`.

- `sale.order` create/write accept header values together with `order_line`
  commands 0-6 in one interactive transaction; every command is validated
  (tuple shape, opcode, comodel fields/types, related ids) before SQL and
  failures roll back the header and earlier commands. CREATE(0) overrides any
  `order_id` in the command values with the parent id
  (`fields_relational.py:1088`); UNLINK(3)/CLEAR(5)/SET(6) delete the line
  rows because `order_id` is `ondelete='cascade'`
  (`fields_relational.py:1052-1060`). CREATE(0) creates one line per target
  parent id on a multi-id write; LINK/SET end on the last parent id as in
  Odoo's `recs[-1]` (`fields_relational.py:1098, 1116`).
- `sale.order` total recomputation (`web.writes.sale-order.totals.ts`) uses
  `@odoo/addon-sale`'s `computeSaleLineAmount` and `computeSaleOrderAmounts`
  over `@odoo/pkg-tax`, from the stored line `price_unit`, `product_uom_qty`,
  `discount`, `display_type`, stored percent taxes (`SaleOrderLineTax`,
  `AccountTax`, `AccountTaxGroup`) and order `documentTaxMode`. Display lines
  are excluded from order totals (`sale_order.py:722-723`). The hooks run both
  for header-only writes and after the `order_line` command list, and
  `web_save` reads the projected specification from that same transaction.
- `default_get` returns mapped column defaults and type defaults for
  `sale.order`; `onchange` returns the sanitized safe echo for writable header
  fields (x2many and computed fields ignored), with 400 on invalid
  scalar/date/many2one values.
- `action_archive`, `action_unarchive` and `toggle_active` are served on
  `sale.order` and `purchase.order` through the generic dispatcher and reject
  with 400 naming the missing `active` field, matching Odoo 20's assertion
  that neither model has an active field (`odoo/orm/models.py:5282-5297`).

- `purchase.order` create/write accept header values together with
  `order_line` commands 0-6 in one interactive transaction; every command is
  validated (tuple shape, opcode, required comodel fields, comodel
  fields/types, related ids) before SQL and failures roll back the header and
  earlier commands. CREATE(0) overrides any `order_id` in the command values
  with the parent id (`fields_relational.py:1088`); UNLINK(3)/CLEAR(5)/SET(6)
  delete the line rows because `order_id` is `ondelete='cascade'`
  (`fields_relational.py:1052-1060`). CREATE(0) creates one line per target
  parent id on a multi-id write; LINK/SET end on the last parent id as in
  Odoo's `recs[-1]` (`fields_relational.py:1098, 1116`).
- `purchase.order` total recomputation
  (`web.writes.purchase-order.totals.ts`) uses `@odoo/addon-purchase`'s
  `computePurchaseLineAmount` and `computePurchaseOrderAmounts` over
  `@odoo/pkg-tax`, from the stored line `price_unit`, `product_qty`,
  `discount`, `display_type`, stored percent taxes
  (`PurchaseOrderLineTax`, `AccountTax`, `AccountTaxGroup`) and order
  `documentTaxMode`. Display lines are excluded from order totals
  (`purchase_order.py:33`). The hooks run both for header-only writes and
  after the `order_line` command list, and `web_save` reads the projected
  specification from that same transaction.
- `default_get` returns mapped column defaults and type defaults for
  `purchase.order` (`priority: '0'`, `locked: false`, `order_line: []`,
  `state: false` because `state` is not a writable column); `onchange`
  returns the sanitized safe echo for writable header fields (x2many and
  computed fields ignored), with 400 on invalid scalar/date/many2one values.
  `sale.order` through the generic dispatcher and reject with 400 naming the
  missing `active` field, matching Odoo 20's assertion that the model has no
  active field (`odoo/orm/models.py:5282-5297`).
- `stock.picking` create/write accept header values together with
  `move_line_ids` commands 0-6 in one interactive transaction; every command
  is validated before SQL, related ids are checked inside the transaction and
  failures roll back the header and earlier commands. CREATE(0) overrides any
  `picking_id` in the command values with the parent id
  (`fields_relational.py:1088`); UNLINK(3)/CLEAR(5)/SET(6) null the inverse FK
  because `StockMoveLine.pickingId` is nullable (`onDelete: SetNull`).
  `web_save` projects `move_line_ids` from that same transaction.
- `stock.picking` `default_get` returns `priority: '0'`, `is_locked: true` and
  `move_line_ids: []` with no invented ids; `copy` duplicates the writable
  header fields (not the lines) and derives required locations/policy/company
  from the picking type. `action_archive`, `action_unarchive` and
  `toggle_active` reject with 400 naming the missing `active` field, matching
  Odoo 20 (`stock_picking.py` has no `active` field;
  `odoo/orm/models.py:5282-5297`).

- `project.task` create/write accept header values together with `tag_ids`
  commands 0-6 in one interactive transaction; every command is validated
  (tuple shape, opcode, required comodel `name`, comodel fields/types, related
  ids) before relation SQL and failures roll back the header and earlier
  commands. `ProjectTagsProjectTask.projectTagsId` has `onDelete: Cascade`,
  so DELETE(2) removes join rows for all tasks referencing the deleted tag,
  while UNLINK(3), CLEAR(5) and SET(6) only affect the written parent ids
  (`fields_relational.py:1456-1585`). `create`, `write` and `web_save` share
  this path and `web_save` reads `tag_ids` from that same transaction.
- Default stage, company and folded-stage `state` derivation on `project.task`
  read only stored `ProjectTaskTypeLink`, `ProjectProject.companyId` and
  `ProjectTaskType.fold` rows; no stage id or state transition is invented.
- `crm.lead` create/write validate `0 <= probability <= 100` (`crm_lead.py:249-252`), enforce the won-stage constraint (`:257-262`), force `active: true` and `probability: 100` on a won-stage write (`:760-784`), stamp/clear `date_open`, `date_last_stage_update` and `date_closed` from stored rows and explicit values (`:345-355, 729-737, 776-811`), and maintain `won_status` (`:562-570`) in the write transaction. `default_get` returns session-derived `user_id`/`type` and stored static defaults, with `stage_id: false`. `tag_ids` accepts commands 0-6 with translated `crm.tag.name` values; validation precedes SQL and failures roll back the parent record. See [CRM lead web write](crm-lead-web.md).
- `account.move` create/write accept header values with `line_ids` commands 0-6
  in one interactive transaction; validation, `checkMoveEdit` guards and
  related-id checks precede SQL and failures roll back the header and earlier
  commands. CREATE(0) derives parent-related line columns from the stored
  `AccountMove` (`account_move_line.py:48-98, 643-651`) and header writes or
  reparenting refresh them on existing lines. `resolveLineCommandAmounts`
  preserves CREATE(0)/UPDATE(1) debit/credit/balance intent
  (`account_move_line.py:841-860, 1800-1814`) instead of inferring it from a
  previously stored nonzero balance. Affected parents include old parents of
  referenced lines, so totals refresh on both sides of reparenting. Posted and
  cancelled moves are immutable under the public `checkMoveEdit` policy
  (`checkMoveEdit` in `@odoo/addon-account`, ADR 0016) for `write`,
  `web_save`, `unlink`, `web_unlink` and foreign `line_ids` commands.
  Evidence: `web.writes.account-move.hardening*.spec.ts`,
  `web.writes.relations.parents.spec.ts` and the `web.writes.account-move*.spec.ts`
  suites (transactional fake delegates, not real PostgreSQL semantics).

## Intentional differences (rewrite)
- Both order parent deletion guards append ` (<model> <id>)` to Odoo's
  `UserError` message and report a missing record as 400 `"<model> record <id> not found"`
  instead of relying on Odoo's ORM unlink behavior. Missing, null or unknown
  stored state fails closed (Odoo's behavior for such rows is not verified),
  and only the parent state check is ported: line-level deletion restrictions,
  ACLs/record rules and concurrent state-change races are not covered. The
  error reaches `/web/dataset/call_kw` as HTTP 400 `BadRequestException` for
  both `unlink` and `web_unlink`, with anonymous calls refused at 403 by the
  shared session policy.
- `crm.lead` intentionally omits automated probability scoring, lead/opportunity conversion, partner/address/email/phone computes, mail/activity side effects, website cleaning, `copy_data` specifics and detailed sales-team ACLs; see [CRM lead web write](crm-lead-web.md).
- Translated `product.template.name` writes always replace the JSON column
  with `{ en_US: value }`; Odoo's translate=True write updates only the
  active language entry of the JSON dict and preserves other languages. No
  `lang` context negotiation is performed, and `onchange` echoes the plain
  Odoo string rather than the JSON value.
- If the `uom.product_uom_unit` external identifier is missing, a
  `product.template` create without an explicit `uom_id` returns 400 naming
  the missing reference instead of inventing an id; `default_get` returns
  `uom_id: false`. Odoo's `env.ref` would fail with a missing-xmlid error
  unless a `default_uom_id` context key supplies one (context defaults are not
  modelled).
- Odoo's `product.template` write ACL requires
  `product.group_product_manager` (`addons/product/security/ir.model.access.csv:8`)
  and applies the `product_comp_rule` multi-company record rule (line 9) plus
  `_check_company_auto`. The rewrite uses the coarse internal-user session
  policy shared by the other writable models; neither the product-manager group
  nor multi-company rules are enforced.
- `service_tracking` and `base_unit_count` are written with their Odoo
  defaults on create to satisfy Prisma's non-nullable columns; variant-driven
  recomputation and the `service_tracking` selection beyond `'no'` are not
  modelled.
- The complete-name formula is the simplified parent-complete-name path
  instead of Odoo's `_get_complete_name` (which prefers the commercial
  company name and joins with a comma).
- `is_company` is a plain stored column with a false default here; Odoo
  computes it (and `commercial_partner_id`, `complete_name`) from the parent
  chain, which also propagates to children when a parent changes. The hooks
  only refresh the records written.
- `web_save` does not process pending attachments, `next_id` or the offline
  replay values; its ids, values and specification are the only inputs.
- Many2many commands are applied sequentially inside the transaction, whereas
  Odoo's `Many2many.write_batch` defers comodel `create` and `delete`
  until after the relation mutations of the command list. Command sequences
  that interleave CREATE(0)/DELETE(2) with CLEAR(5)/SET(6) can therefore order
  their side effects differently.
- Command 2 (DELETE) removes the join rows for the written parent ids and then
  deletes the `PartnerCategory` row. Odoo may refuse to delete a category
  that is still linked to other partners; here `PartnerCategoryMember` has
  `onDelete: Cascade`, so deleting a category removes every partner's link to
  it. Command 1 (UPDATE) writes comodel values without changing the relation,
  as in Odoo's `Many2many.write_batch`.
- CREATE(0) on `res.partner.category` applies `name`, `color`, `active`
  (default true) and `parent_id`, storing the translated `name` as a plain
  string in the JSON column; Odoo also generates a random default `color`,
  maintains `parent_path`, and computes `display_name` from the parent
  chain. `copy` still skips x2many fields (no relation duplication).
- One2many commands execute sequentially inside the transaction, whereas Odoo's
  `One2many.write_batch` defers comodel `create`, `delete` and link writes to
  `flush()` and skips CLEAR(5)/SET(6) unlinking in creation mode
  (`allow_full_delete = not create`, `fields_relational.py:1053, 1100-1110`).
  Command sequences that interleave CREATE(0)/DELETE(2) with CLEAR(5)/SET(6)
  can therefore order their side effects differently; commands may also perform
  redundant intermediate inverse-FK writes for multi-id `write` calls before
  ending on the same last parent id as Odoo.
- `child_ids` read projection returns every `Partner.children` row; Odoo's
  `domain=[('active', '=', True)]` and comodel domain check on created/linked
  children (`fields_relational.py:1054, 1072, 1080`) are not applied, and
  `context={'active_test': False}` is not modelled. Comodel access rights and
  record rules are likewise absent.
- Partner child commands do not trigger the stored `complete_name` and
  `commercial_partner_id` recomputation on the child: `afterCreate`/
  `afterWrite` only refresh the written parent ids, while Odoo's `parent_id`
  inverse recomputation propagates through the hierarchy
  (`res_partner.py:_compute_complete_name`, `_compute_commercial_partner`).
  A `DELETE(2)` on a child deletes the `Partner` row directly without Odoo's
  ORM unlink cleanup cascade.
- `res.partner` onchange returns bare ids and `false` for many2one fields,
  whereas Odoo's `web_read` serialization formats them as `[id, display_name]`
  pairs (`fields_relational.py:363-375`). `warning: false` is always returned
  when no warning occurred; Odoo omits the `warning` key. Other allow-listed
  models keep the sanitized safe echo instead of their Odoo onchange handlers.
- `_onchange_vat` ports only the deterministic `validation=False` formatting
  path: `split_vat`/`_format_vat_number` use separator cleaning and uppercase
  rather than python-stdnum's per-country `compact`, localization
  `format_vat_*` overrides are absent, and `_check_vat_number`/stdnum
  `is_valid` plus the company-country cross-border fallback
  (`_run_vat_checks(..., validation='setnull')`, lines 1471-1479) are not
  ported. `EU`/`EU_PREFIX` group codes come from the stored country group
  tables; if those rows are unavailable the group sets are empty and the
  EU-prefix branches do not apply.
- `res.partner` onchange applies only `type: 'contact'`, `active: true` and
  `color: 0` defaults on `first_call`; Odoo's `default_get` can also derive
  defaults from context/session (lang, tz, country, company), and other computed
  fields (`display_name`, `complete_name`, `email_formatted`, ...) are not
  recomputed. A new record's self-reference `commercial_partner_id` is
  represented as `false`; on an existing record with no parent it is the
  record's id. `self.check_access` (line 2248) is not run by onchange.
- When `fields_spec` is omitted or empty, all simple `res.partner` fields are
  treated as requested (Odoo returns an empty `value` for an empty spec).
  Unknown/x2many/non-writable input fields are ignored as in the safe echo;
  invalid scalar/many2one values are rejected with 400.

- `sale.order.line` command values accept only the minimal descriptor fields;
  `price_subtotal`/`price_total` (computed in Odoo,
  `sale_order_line.py:1079-1089`) and `tax_ids` are not writable through
  commands. Odoo's DB CHECK constraints on `sale_order_line` (accountable
  required fields, non-accountable null fields, section fields) are enforced by
  PostgreSQL, not by the rewrite's value validation.
- `sale.order.order_line` writes execute sequentially in the transaction,
  whereas Odoo's `One2many.write_batch` defers comodel `create`/`delete`/link
  writes until `flush()` and skips CLEAR(5)/SET(6) unlinking in creation mode
  (`allow_full_delete = not create`, `fields_relational.py:1049-1118`).
  Comodel domains, access rights and onchange recomputation are absent.
- `sale.order` `name` sequence generation (`sale_order.py:1457-1470`),
  `date_order` default `fields.Datetime.now` (`sale_order.py:120-126`),
  partner-derived address defaults, pricelist price recomputation, `write`'s
  confirmed-order pricelist guard (`sale_order.py:1501-1504`),
  and `copy_data`'s line duplication (`sale_order.py:1477-1486`) are not
  ported. `_unlink_except_draft_or_cancel` (`sale_order.py:1490-1499`) is
  ported as a stored-state `beforeUnlink` guard; see the Sale order mapping.
  `copy` duplicates only writable header scalars/many2ones and recomputes zero
  totals for the new order.
- `sale.order` `onchange` is the generic safe echo rather than Odoo's
  partner-dependent onchanges; `default_get` returns type defaults
  (`date_order: false`, `state: false`) rather than the current time or
  `'draft'`, because those create defaults are unmapped columns.
- `date`/`datetime` writes accept only Odoo wire UTC strings and false/null;
  timezone offsets, JS `Date` instances and `false` to clear a selection field
  are rejected with 400, except the explicit purchase line `displayType`
  nullable-selection opt-in described above. `name_create` on `sale.order` and `purchase.order`
  fails with 400 because their required header fields are absent.

- `purchase.order.line` command values accept only the minimal descriptor
  fields; `price_subtotal`/`price_total` (computed in Odoo,
  `purchase_order_line.py:152-165`) and `tax_ids` are not writable through
  commands. Odoo's DB CHECK constraints on `purchase_order_line`
  (`_accountable_required_fields`, `_non_accountable_null_fields`,
  `purchase_order_line.py:131-138`) are enforced by PostgreSQL, not by the
  rewrite's value validation; CREATE(0) does not derive `uom_id`,
  `date_planned` or `company_id` from the product/seller/order, so a
  non-display line created through commands may fail those CHECK constraints
  on a real database.
- `purchase.order.order_line` writes execute sequentially in the transaction,
  whereas Odoo's `One2many.write_batch` defers comodel `create`/`delete`/link
  writes until `flush()` and skips CLEAR(5)/SET(6) unlinking in creation mode
  and after CREATE/LINK in the same batch
  (`allow_full_delete`, `fields_relational.py:1049-1118`). The guard preserves
  the rewrite's current ownership at each command, not Odoo's deferred order;
  see [the exact known differences](purchase-order.md#purchase-line-safety-wave-93).
  Comodel domains, access rights and onchange recomputation are absent.
- `purchase.order` `name` sequence generation (`purchase_order.py:440-445`),
  `date_order` default `fields.Datetime.now` (:91), currency/partner defaults
  (`_compute_currency_id`, :527-534), `document_tax_mode` derivation from the
  company (:543-551), approval checks (`_check_approval_allowed`), date-planned
  recomputation from lines (:260-269), `write`'s state guard (:499-502),
  and `copy`'s line duplication (:470-477) are not ported.
  `_unlink_if_cancelled` (:475-479) is ported as a stored-state
  `beforeUnlink` guard; see the Purchase order mapping. `copy` duplicates
  only writable header scalars/many2ones and recomputes zero totals for the
  new order. `default_get` returns type defaults
  (`state: false`) rather than the current time or `'draft'`, because those
  create defaults are unmapped columns. `onchange` is the generic safe echo
  rather than Odoo's partner/company/fiscal-position handlers.
- `stock.picking` writes do not create or synchronise `stock.move` rows
  (`stock_picking.py:703-751`, `stock_move_line.py:349-435`), reserve quants or
  update `_compute_state`, `_compute_scheduled_date`, `_compute_date_deadline`,
  `_compute_location_id`/`_compute_location_dest_id` (including supplier/customer
  partner overrides), `_autoconfirm_picking`, sequence-based `name` generation
  (`stock_picking.py:674-700`) or the picking-type-change guard on done/cancel
  pickings (`stock_picking.py:704-705`). `unlink` does not cancel/unlink moves;
  Prisma's `onDelete: SetNull` leaves `StockMove.pickingId` and
  `StockMoveLine.pickingId` null.
- `stock.move.line` command CREATE(0) derives company, source/destination
  locations and UoM from the parent picking and product, and does not run
  Odoo's `_onchange_quantity`, `_onchange_serial_number`,
  `_onchange_putaway_location`, lot/serial creation, packaging integrity,
  `quantity_product_uom` UoM conversion, `picked` recomputation,
  `_check_positive_quantity` or `_unlink_except_done_or_cancel`
  (`stock_move_line.py:154-189, 191-297, 349-435, 553-585`).
- `stock.picking.state` is writable only as a plain column in the stored
  schema, but the rewrite treats it as read-only computed, matching Odoo 20's
  `compute='_compute_state', readonly=True` (`stock_picking.py:54-68`);
  `scheduled_date` accepts explicit values but has no `_set_scheduled_date`
  inverse onto moves (`stock_picking.py:460-467`).
- `stock.picking` uses the coarse internal-user session policy shared by the
  other write surfaces rather than Odoo's `stock.group_stock_user` ACLs,
  `check_company` constraints and multi-company record rules.

- `project.tags` CREATE(0) stores `name` as `{ en_US: value }` in the Prisma
  Json column (as the read surface's `resolveTranslatedText` expects) and does
  not generate Odoo's random `color` default `_get_default_color`
  (`project_tags.py:13-14, 17-19`), nor maintain `project.tags.name` uniqueness
  as a 400 (`project_tags__name_uniq` is enforced by the database).
- `project.task` folded-stage `state: '1_done'` derivation is limited to the
  stored `ProjectTaskType.fold` flag; Odoo's `write` also sets
  `date_end` (`update_date_end`, `project_task.py:1496-1501`) and
  `date_last_stage_update`, sends stage rating mail, triggers recurrence
  `_inverse_state` (`project_task.py:455-458`) and recomputes dependency-driven
  `state`/`is_closed` (`project_task.py:398-416`). None of those workflow side
  effects, nor `_compute_stage_id`, `_compute_company_id`, `_compute_project_id`,
  `_compute_partner_id` and `_compute_milestone_id` recomputation on related
  field changes, are ported.
- The `project.task` write surface does not port recurrence creation/next occurrences
  (`project_task.py:1248-1253, 1366-1374`), sub-task propagation and
  `display_in_project` computes (`:365-379, 1338-1342`), milestone validation
  and sub-task propagation (`:1301-1342`), quick-creation `#tag`/`!` title
  parsing (`:810-820`), `user_ids`/personal stages and `date_assign`
  (`:1428-1433`), timesheets, mail followers/subscriptions and tracking
  (`:1288-1483`), or portal/project-sharing ACLs, record rules and
  `parent_id` self-parent guard (`:1106-1118, 1338`). Writes use the coarse
  internal-user session policy shared by the other writable models.
- `project.task.copy` duplicates only writable header scalars/many2ones;
  Odoo's `copy_data` dependency reset, tag/user/child copying and
  `_resolve_copied_dependencies` (`project_task.py:870-1015`) are not ported.
- Relation commands are pre-validated for referenced related ids before any
  command SQL (`checkRelatedIds`), so a CREATE(0) id cannot be referenced by a
  later LINK/UPDATE/DELETE/SET command in the same list; Odoo's
  `Many2many.write_batch` defers comodel create/delete until `flush()` and
  allows such interleaving. It also skips CLEAR(5)/SET(6) unlinking in creation
  mode (`allow_full_delete = not create`, `fields_relational.py:1053,
  1100-1110`), whereas the rewrite executes commands sequentially in creation
  mode too.
- `account.move` creation requires `date`, `move_type` and `journal_id` from
  the client and derives `company_id` / `currency_id` only from the stored
  `AccountJournal` row; it does not consult session `company`, today's date,
  default journal search (`_search_default_journal`, `account_move.py:960-985`)
  or move-type journal domains. `state` writes and archive/toggle_active fail
  400, and no sequence, posting or review effects are produced. A journal change
  on write derives company/currency the same way and rejects an explicit
  company_id/currency_id that disagrees with the journal (400, rollback).
- `account.move.line_ids` command values validate only the minimal stored
  comodel fields; line `date` and `ref` overrides do not propagate an inverse
  write to the parent move, and `line_ids` is not duplicated on `copy`.
  Explicit `date`/`ref` overrides win over parent refresh when the header does
  not set the same field in the same call; both together are rejected with 400.
  Negative `debit`/`credit` (Odoo storno), nonzero amounts on note/section
  lines, ambiguous simultaneous amounts, missing parent moves and parents
  without `currency_id` return 400 and roll back.
- `account.move` posted/cancelled immutability is intentionally stricter than
  Odoo's `write` (which allows non-accounting field edits on a posted move):
  the rewrite reuses `checkMoveEdit` from `@odoo/addon-account` to reject all
  non-empty generic writes, `web_save`, `unlink`, `web_unlink` and relation
  commands touching lines whose old parent is posted/cancelled (ADR 0016). An
  empty write stays a no-op.
- Line `amount_currency` is never converted or recomputed from a currency rate;
  header totals use the stored `amount_currency` values as-is, so a line edit
  that does not also update `amount_currency` leaves the header total based on
  the old stored `amount_currency`.

## Sales product-change command guard (wave 96)

The source-backed [sales ledger](sale-order.md#sales-line-product-change-safety-wave-96)
records the exact predicate, strict-data boundary, permanent evidence and
completed [independent verification](sale-order.md#independent-wave-96-verification-2026-12-30):
1,935/1,935 PostgreSQL cases and the same 1,935/1,935 HTTP cases, unchanged
Wave 94/95 regressions and captured-resource cleanup. At reference
`67611077d3eee3553491e6e6a8afe5d538dbeb7b`,
`sale_order_line.py:1688-1700,1887-1890` refuses changed `product_id` for a
stored down payment, cancelled owner, or sale owner with lock/positive invoiced
or delivered quantity. Product equality uses the canonical supported many2one
normalization and stored FK, never a display label; invoice links do not infer
quantity. SQL-null flags/quantities are false/zero. Invalid/missing stored data
fails closed under the explicitly stricter validation in the sales ledger.

The parent `order_line` UPDATE guard now checks display-type conversion, product
change, then protected-field lock refusal, in that order for valid input.
Whole-request command validation remains before SQL. Actual transaction-local
owner state/lock is read after header and earlier tuple changes; selected outer
parents, stale stored-related line state and caller flags have no authority.
`write`, `web_save`, parent `create` and empty-id `web_save` creation propagate
the same existing-line check. New-line CREATE and non-product edits do not
invoke product updatability; direct line DML and authority fields stay read-only.

No shared executor or purchase/account/partner behavior changes. Immediate tuple
and parent-visit order is preserved, including owner changes through UPDATE,
LINK and SET. Source `One2many.write_batch` defers inverse writes until flush
(`fields_relational.py:1049-1118`), so those sequences are not asserted equivalent.
The rule is not a blanket move/delete ban. Existing deletion exceptions, locked
name-only exemption, LINK/SET lock rules and old/intermediate/new parent totals
remain. A late product refusal rolls back earlier header/create/edit/delete/move
work. No new onchange, repricing, workflow, ACL/company, browser, live-Odoo or
concurrency claim is made; completed Wave 94/95 evidence stays complete.

The existing non-accountable-line CHECK (`sale_order_line.py:28-31`) still
forbids a product on section/subsection/note lines. Independent QA retained 18
such attempts as required CHECK refusals with rollback after correcting its
initial success expectation, without changing production or constraints. Those
18 CHECK errors and two deliberate late product-FK errors return HTTP 500 here;
this is a documented response-translation gap, not Odoo error-response parity.

## Gaps
- `purchase.order` parent deletion now correctly refuses `draft`, `sent`,
  `to approve` and `purchase` orders, but the cancellation workflow
  (`button_cancel`, `action_cancel`) and state writes are not available in the
  generic surface: only stored `cancel` fixtures can be deleted. Purchase line
  command deletion/type guards are covered by wave 93 unit and independent
  PostgreSQL/HTTP checks, with the ordering limits above; direct purchase line
  DML stays unsupported. Wave 94 adds sales deletion/type guards with its real
  down-payment, analytic and subsection-conversion exceptions, also verified
  independently on PostgreSQL and HTTP. Wave 95 guards exposed locked
  sales-line writes through commands 1/4/6 with explicit LINK/SET and ordering limits; product-updatability
  restrictions are bounded by Wave 96 above; other workflows remain gaps. Neither suite proves concurrent
  owner/state-change safety or full ACL/company policy.
- onchange beyond the five `res.partner` handlers: no computed/default fields
  other than `commercial_partner_id` and `is_company`, no x2many command
  recomputation (`child_ids`, `category_id`, `tag_ids`), no required/domain/warning
  changes, and no onchange handlers on other models.
- x2many commands beyond `res.partner.category_id`,
  `project.task.tag_ids`, `res.partner.child_ids`, `sale.order.order_line`,
  `purchase.order.order_line`, `stock.picking.move_line_ids` and
  `account.move.line_ids`: other one2many and many2many fields without a
  `ModelWrites.one2many`/`ModelWrites.many2many` descriptor reject non-empty
  command lists with 400; empty lists are no-ops. Odoo also accepts bare id
  lists, recordsets and `false`/`null` as shorthand for SET/CLEAR, while this
  parser requires explicit 3-element tuples. Comodel access rights, record
  rules, comodel domains, onchange command recomputation and Odoo's category
  `display_name` are not applied to command values.
- pending attachments in web_save: the `PENDING_ATTACHMENTS_KEY` context
  attachments are neither checked nor bound to the saved record.
- next_id: `web_save` ignores Odoo's optional `next_id` argument.
- web_save_multi and web_save_offline are not served.
- web_unlink's FK pinpointing: a blocked delete surfaces the Prisma error; it
  is not retried record by record to name the blocking model or the blocked
  ids, and no archive suggestion is returned.
- res.users write: `res.partner`, `product.template` and the other mapped
  config models listed in `apps/web/src/core/network/routes.ts:WRITABLE_MODELS`
  have write surfaces; `res.users` (and the other allow-listed models) stays
  read-only.
- Access is coarser than Odoo's: ir.model.access checks and record rules are
  not applied, only the session group policy. Multi-company record rules are
  likewise absent.
- Field-level behavior is partial: no `readonly` enforcement, no computed or
  inverse fields beyond the two partner stored computes, no selection
  validation for selections without an exposed value list (lang, tz), and no
  date/datetime writes. `product.template` onchange has no Odoo handlers
  (`_onchange_uom_id`, `product_template.py:698-710`).

- `stock.picking` business effects: no stock reservation, quants, lot/serial
  tracking, quality checks, packaging, stock valuation or picking workflow
  button effects (`action_confirm`, `action_assign`, `button_validate`,
  `action_cancel`, returns/backorders). `stock.move`-based `move_ids` and
  `stock.picking.type` sequence generation are not served; `name_create` on
  `stock.picking` fails with 400 because `picking_type_id` is absent.

## Unknown
- Exact parity of the `account.move` stored-total, related-field and
  amount-intent recomputation against a running Odoo 20 instance for tax
  repartition lines, cash rounding, fiscal positions, foreign-currency rates
  and payment-term synchronization; these effects are out of scope and
  unverified here. Regression specs use transactional fake Prisma delegates and
  are not evidence of real PostgreSQL constraint, cascade or isolation behavior.
- How Odoo serializes a create recordset over RPC in every client path; the
  rewrite returns the new id, the shape the copied webclient's
  `orm.create` consumes.
- The exact record-rule and company filtering Odoo applies to each write on
  `res.partner` and `product.template`; the rewrite has no record rules to
  compare.
- Odoo's language negotiation for `translate=True` fields in `default_get`,
  `create` and `write` with a non-English session `lang` context; the
  rewrite always uses `en_US`.

## Persisted sales-line editability read metadata (wave 97)

The [sales ledger](sale-order.md#persisted-sales-line-editability-reads-wave-97)
records source, conversions, validation, permanent red/green tests and limits.
`product_updatable` and `product_uom_readonly` are readonly Boolean metadata
and persisted-line read projections, not new write authority. Parent commands,
creation paths and direct line DML cannot write them; defaults/onchange do not
compute unsaved-line authority. The private product decision is shared with
Wave 96 without changing its checks, errors or same-product lock behavior.
In Wave 97 only line `read`/`search_read`/`web_read`/`web_search_read` project the flags;
a parent nested `order_line` specification returned ids until Wave 98. No write executor,
session policy, schema, workflow, frontend or other model changes are included.
Independent [Wave 97 verification](sale-order.md#independent-wave-97-verification-2026-12-30)
passed the same 1,639-case matrix on PostgreSQL and HTTP, the 14-case baseline
and unchanged Wave 94/95/96 regressions. All 44 suite cleanup records report
zero captured residue; 33 sessions were revoked and all owned API PIDs exited.
Two deliberate late product-FK cases return HTTP 500 with verified rollback,
not Odoo error-translation parity. Completed earlier-wave evidence and
assertions remain unchanged.

## Nested sales save responses (Wave 98)

Pinned `addons/web/models/models.py:219-232` writes or creates before returning
`record.web_read(specification)`; `odoo/http/retrying.py:56-67,111-112` runs
the request callback before successful commit. In the rewrite `web.writes.ts`
passes `prismaOver(tx)` to `webRead`. The [Wave 99 projection](sale-order.md#nested-sales-line-ordering-and-expansion-wave-99)
uses that same client for persisted lines and owners. Transactional dispatch
tests cover new orders, renamed owners, product removal, inverse moves, and a
late computed-field rejection rolling back header, creation, edit, deletion,
move and affected totals. No executor, tuple ordering, product guard, lock or
deletion rules changed. Wave 99 orders the uncommitted lines and limits
detail per parent. Dispatch tests with doubles cover a sorted creation response
and rollback after an invalid order, invalid limit or in-prefix flag error.
Relation context remains unsupported. [Independent Wave 99 verification](sale-order.md#independent-wave-99-verification-2026-12-30)
passed all 184 save cases on PostgreSQL and HTTP. These include 40 successful
saves with previously rejected options and 80 rollback checks with invalid
requests. Failed creates left no order and restored moved lines to their
original owners.

**Historical evidence (2026-12-30).** [Independent Wave 98 verification](sale-order.md#independent-wave-98-verification-2026-12-30)
passed the same 1,023 cases on PostgreSQL and HTTP. These include 252 save
cases, of which 100 had accepted invalid nested response requests before the
change. Rejected saves preserved captured rows and links, including the
previous owner of a moved line. Live Odoo differential behavior is unknown.

## Stored sales line facts in save responses (Wave 100)

`web_save` projects [stored line facts](sale-order.md#stored-sales-line-facts-wave-100)
through the same transactional `web_read` described above. The fields are
read-only in `fields_get`. Direct line mutations remain denied. Parent CREATE
and UPDATE tuples cannot set `is_downpayment`, `qty_delivered` or `qty_invoiced`.
The command allowlists, immediate execution order, locks and product guard
are unchanged. `web.reads.sale-facts.spec.ts` checks created and moved lines
and restoration of the header, lines and totals after a late quantity error
with a transaction double.

[Independent Wave 100 verification](sale-order.md#independent-wave-100-verification-2026-12-31)
passed 148 parent `web_save` cases on PostgreSQL and HTTP. These include
48 moves using UPDATE, LINK or SET, with checks on both owners and totals.
Eight late invalid product selections restored the prior rows and links.
Eight invalid line selections left no new order. The matrix also verified
that forged context could not authorize a product change. Across `write`
and `web_save`, all 96 attempts to set a stored fact through a parent command
failed without changing captured records. All 20 direct line mutations failed.

## Delivery progress in save responses (Wave 101)

**Partial, read-only.** Nested `web_save` reads [delivery progress](sale-order.md#delivery-progress-and-service-overage-wave-101)
from the transaction after product and quantity changes. A late conversion
failure rolls back the save in the `web.reads.sale-delivery.spec.ts` double.
All three fields remain unavailable to parent CREATE and UPDATE commands.
Direct line writes remain denied. Read permissions, current-owner checks,
product editability, locks, command ordering and precompute are unchanged.

Odoo declares the fraction writable and its onchange updates delivered quantity
(`addons/sale/models/sale_order_line.py:294-297,1166-1169`). The view restricts
editing to manual delivery on non-down-payment lines with nonzero ordered
quantity (`addons/sale/views/sale_order_views.xml:797-823`). The rewrite has
no such edit or onchange. It does not refresh stored methods or run delivery
or invoice workflows.

[Independent Wave 101 verification](sale-order.md#independent-wave-101-verification-2026-12-31)
passed 148 parent `web_save` cases on both PostgreSQL and HTTP. These
included 48 line moves with UPDATE, LINK or SET and 16 late projection
failures. Eight failures restored existing owners, lines and related links.
Eight prevented creation of a new order. All 96 attempts to set the three
fields via parent commands and all 20 direct line mutations were refused.
Four additional quotient overflow cases on each transport rolled back the
header change and line creation when the nested response failed.

## Order overages in save responses (Wave 102)

**Partial.** `sale.order.web_save` reads the
[order indicators](sale-order.md#order-overage-indicators-wave-102) from the
transaction's current order and line relation after commands. The local
`callModel` tests in `apps/api/src/web/web.reads.sale-overages.spec.ts` cover
product and quantity changes, deletion, rollback on late projection failure
and refusal of both fields on create, write and save. Odoo's stored
`invoice_overages` is writable; this API deliberately keeps it read-only.

At `67611077d3eee3553491e6e6a8afe5d538dbeb7b` under `addons/sale/`, the
wizard separately checks selected orders, defaults its own flag and writes
it back (`wizard/sale_make_invoice_advance.py:31-34,77-89`). Compare
`models/sale_order_line.py:1363-1395` for invoiceable quantities,
`views/sale_order_views.xml:280-287` for button visibility and
`tests/test_sale_to_invoice.py:2063-2128` for invoicing scenarios. This wave
adds no wizard, invoicing, recomputation, onchange, action authorization or
access changes. Those behaviors and live transaction parity are unverified.

[Independent Wave 102 verification](sale-order.md#independent-wave-102-verification-2026-12-31)
passed 148 parent `web_save` cases on PostgreSQL and HTTP. They included
48 moves, 32 removals of the last overage and 32 changes to products or
quantities. Sixteen late projection failures rolled back existing or new
orders. Four more restored writes after invalid stored quantities. The
API refused all 160 attempts to set the flags on headers or in line commands,
including 80 anonymous requests. In a separate suite eight sequence changes
moved an overflowing line ahead of the first overage. Each failed response
restored the previous sequence and header on both transports.

## Line invoicing in save responses (wave 103)

`web_save` projects [line invoicing fields](sale-order.md#line-invoicing-reads-wave-103)
from the transaction after commands. Product and owner changes affect policy;
state, price, quantities, invoice links, overages, amounts, moves and caller
context never refresh or overwrite stored `qty_to_invoice` or `invoice_status`
here. Both may be stale. No defaults, precomputation or new writes. Direct line
writes and nested CREATE/UPDATE of these fields remain refused; lock and product
guards are unchanged. `web.reads.sale-invoicing.spec.ts` covers repricing and
product changes, write refusals and rollback of the header, lines and totals on
late quantity validation failure.

[Independent Wave 103 verification](sale-order.md#independent-wave-103-verification-2026-12-31)
passed 144 parent `web_save` cases on each transport. In 96 moves, productless
lines took the new owner's company policy and product lines kept their product
policy. Sixteen direct company changes also returned the expected policy.
Eight invalid projections on new orders and eight late failures after moves
rolled back. Eight additional sequence changes brought an invalid stored
quantity into the expanded lines. Those saves also rolled back. The API refused
96 nested writes (48 anonymous), 20 direct line mutations and four protected
product changes. Snapshots of the affected data matched after each refusal.

## Sale lock actions (Wave 107)

**Partially ported.** Only `sale.order` serves `action_lock` and `action_unlock`.
Both `call_kw` and `call_button` return `false`; Odoo passes through `None`
for `call_kw` and returns `False` for these buttons (`addons/web/controllers/dataset.py:28–41`).
One positional list of positive IDs is required. Duplicates collapse in request
order. Malformed arguments and missing records return 400. Empty lists still
require an authorized session.

The actions use the [Wave 106 sales policy](#sale-invoicing-actions-wave-106)
inside the transaction (`addons/sale/security/ir.access.csv:29–41`). Managers,
all-leads salespeople, account invoicing users and verified internal system
user 1 may act across owners. Personal salespeople may act on their own and
unassigned orders. Default or additional company membership is mandatory for
every order. Missing or untrusted actors and denied selections return 403.
Request identity, groups, sudo, context and order values grant no access.
Odoo shows Unlock to managers on locked orders and Lock to managers with
`sale.group_auto_done_setting` on unlocked confirmed orders
(`addons/sale/views/sale_order_views.xml:354–359,381–390`). These visibility
rules do not gate the model methods. UI and generic header writes are unchanged;
the latter can set `locked` without this action policy.

The whole selection is checked before writes. Updates acquire row locks by
ascending ID and match observed company, owner, state and lock. A lost match
returns 409 and rolls back the batch. Skipped rows get no update guard.
Changes restored before the comparison can escape detection. The guards do
not serialize role or membership changes, concurrent line edits, invoice
links or invoice status changes. Concurrent behavior against Odoo remains
unknown. Evidence: `apps/api/src/web/web.sale-lock.spec.ts` with transaction
doubles. The local database has an internal system administrator but lacks
the sales role identifiers. Tests with doubles cover the other role paths.

The [independent run](sale-order.md#independent-wave-107-verification-2026-12-31)
covered both URL forms of `call_kw` and `call_button`. Each route handled 92
dataset calls and refused one more after logout. Of 372 requests, 280 returned
201, 72 returned 400 and 20 returned 403. Anonymous actions and mixed-company
selections with forged context failed. The two earlier sessions remained
intact and the test API exited.

Eight PostgreSQL tests submitted the same action twice with reversed ID
order. All 16 calls failed before implementation. After implementation nine
succeeded and seven returned 409. At least one call per pair succeeded.
The four orders reached the requested lock state. All 96 direct line
observations matched. Unrelated fields stayed unchanged, no notes appeared
and no fixtures remained. Opposing actions were outside these tests.

## Sale invoicing actions (Wave 106)

**Partially ported.** Only `sale.order`
serves `action_close_invoicing` and `action_reopen_order`. Both dataset
families return `false` on success, including authorized empty lists. Odoo
`addons/web/controllers/dataset.py:28–41` returns `False` for these buttons
and passes through `None` for `call_kw`. The API requires one positional ID
list and rejects missing records. Raw create, write, web_save and copy defaults
cannot set the flag or status; copies omit both. The flag is readonly here
although Odoo declares a regular boolean with `copy=False`.

The session writer must be active, internal, nonpublic and non-shared (null
share accepted), with default or explicit company membership for every order.
Inherited `res.groups` identifiers grant managers, all-leads salespeople and
account invoicing users access across owners; personal salespeople can act on
own or unassigned orders. Only internal system user 1 gets the additional
administrator path, still company restricted. The reference seed lacks sales
role identifiers. This bounded policy differs from the full record-rule engine,
context-selected companies and Odoo superuser mode (`addons/sale/security/ir.access.csv:29–41`,
`odoo/orm/utils.py:23`, `environments.py:64–67`). No UI changes: Odoo shows
reopen to sales managers for closed confirmed orders and binds close to a
form/list server action (`addons/sale/views/sale_order_views.xml:392–397,1413–1419`).

One transaction validates the selection and updates in ID order, checking
observed owner, company, state, status and flag. A lost update returns 409;
a note failure rolls back the batch. No locks protect concurrent changes to
roles, memberships, lines, sidecars, company settings or skipped orders. Changes
that restore all observed values before the update are undetectable.

Each actual transition inserts one internal `mail.message` notification with
order ID, session partner, English body, date and signature disabled. A missing
or wrong-model `mail.mt_note` leaves the subtype null (absent in the reference
seed). Compared with `addons/mail/models/mail_thread.py:3030–3101`, this omits
mail threading identifiers, sender and reply addresses, translation, tracking,
recipients, notifications and delivery. See `web.sale-invoicing*.spec.ts` and
[status behavior](sale-order.md#manual-invoicing-wave-106).

The [independent run](sale-order.md#independent-wave-106-verification-2026-12-31)
covered both URL forms of `call_kw` and `call_button`. Of 384 HTTP requests,
234 returned 201, 130 returned 400 and 20 returned 403. Anonymous actions,
mixed-company selections with forged context and four requests after logout
were refused. The two earlier sessions remained intact. The test API exited.
Sales role inheritance, alternative note subtypes and rollback on note failure
were exercised with transaction doubles.

Eight PostgreSQL tests sent the same action twice with opposite ID order.
Before implementation all 16 calls failed. After implementation eight calls
succeeded and eight reported conflicts. The four orders had exactly 20
transition notes. The checks found no changes to unrelated fields or lines
and no remaining fixtures. This covers concurrent calls with the same target
state. It does not establish isolation from concurrent line or permission edits.
