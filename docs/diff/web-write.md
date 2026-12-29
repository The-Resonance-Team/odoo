# Web write surface

The webclient's write methods on the allow-listed models, served through
`/web/dataset/call_kw` by `apps/api/src/web/web.writes.ts` (engine),
`web.writes.values.ts` (value validation and conversion),
`web.x2many.ts` (x2many command parser), `web.writes.relations.ts`
(relation command execution), `web.writes.partner.ts` (the `res.partner`
mapping, its relation descriptors and stored computes) and
`web.writes.product-template.ts` (the `product.template` mapping and UoM
default).
The Odoo 20 sources are `odoo/orm/models.py` (create, write, unlink,
name_create, default_get), `odoo/orm/commands.py` (Command IntEnum),
`odoo/orm/fields_relational.py` (Many2many.write_batch and
One2many.write_batch), `odoo/addons/base/models/res_partner.py`,
`addons/product/models/product_template.py` and
`addons/web/models/models.py` (web_save, web_unlink, onchange); the pinned
source is `odoo-old`. The read projection these methods return through is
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
| `commands.py:Command` + `fields_relational.py:Many2many.write_batch` | `web.writes.relations.ts:applyWriteRelations` | Served on `res.partner.category_id`: commands 0-6 applied in the parent write transaction |
| `commands.py:Command` + `fields_relational.py:One2many.write_batch` | `web.writes.relations.ts:applyWriteRelations` | Served on `res.partner.child_ids`: commands 0-6 applied in the parent write transaction |
| `web/models.py:192 web_save` | `web.writes.webSave` | Served: creates when ids is empty, writes otherwise, then projects `web_read(specification)` in the same transaction |
| `web/models.py:2236 onchange` | `web.onchange.dispatchOnchange` | Served: Odoo-faithful `res.partner` recomputation of the five `@api.onchange` handlers and computed commercial fields; safe echo `{ value, warning: false }` on the other allow-listed models |
| `web/models.py:281 web_save_multi` | - | Not served: 400 |
| `web/models.py:234 web_save_offline` | - | Not served: 400 |

The remaining entries (`web_resequence`) stay 400; `action_archive`,
`action_unarchive`, `copy` and `toggle_active` are served on writable models
by `web.orm.dispatch.ts`. A write method on a model without a write surface
is a 400 naming the model read-only; the served methods on `res.partner` and
`product.template` are create, write, unlink, web_unlink, name_create,
web_save, copy, action_archive, action_unarchive and toggle_active.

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

## Verified against Odoo 20
- Values are validated before any SQL: an unknown field, a field that is not
  writable, a wrong scalar type (char/text string, boolean boolean, integer
  integer, float/monetary finite number, selection one of its values) or a bad
  many2one (false/null clears, a number id or `[id, name]` sets, anything else
  fails) is a 400, never a silent drop. Required fields (field metadata
  `required`, e.g. `product.template.name`) must be present on create.
  Unsupported x2many commands and fields without relation metadata are
  explicit 400s (see below).
- Access follows the session access flags: a missing session or the public
  user is a 403; a `policy: 'admin'` model also needs `is_admin` and a
  `policy: 'system'` model needs `is_system` (`session.access.ts`).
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

## Intentional differences (rewrite)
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

## Gaps
- onchange beyond the five `res.partner` handlers: no computed/default fields
  other than `commercial_partner_id` and `is_company`, no x2many command
  recomputation (`child_ids`, `category_id`), no required/domain/warning
  changes, and no onchange handlers on other models.
- x2many commands beyond `res.partner.category_id` and
  `res.partner.child_ids`: other one2many and many2many fields without a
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

## Unknown
- How Odoo serializes a create recordset over RPC in every client path; the
  rewrite returns the new id, the shape the copied webclient's
  `orm.create` consumes.
- The exact record-rule and company filtering Odoo applies to each write on
  `res.partner` and `product.template`; the rewrite has no record rules to
  compare.
- Odoo's language negotiation for `translate=True` fields in `default_get`,
  `create` and `write` with a non-English session `lang` context; the
  rewrite always uses `en_US`.
