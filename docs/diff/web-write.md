# Web write surface

The webclient's write methods on the allow-listed models, served through
`/web/dataset/call_kw` by `apps/api/src/web/web.writes.ts` (engine),
`web.writes.values.ts` (value validation and conversion) and
`web.writes.partner.ts` (the `res.partner` mapping and stored computes).
The Odoo 20 sources are `odoo/orm/models.py` (create, write, unlink,
name_create) and `addons/web/models/models.py` (web_save, web_unlink,
onchange); the pinned source is `odoo-old`. The read projection these
methods return through is documented in [Web client bootstrap](web-bootstrap.md).

## Method mapping

| Odoo 20 source | Rewrite entry point | Status |
| --- | --- | --- |
| `models.py:create` | `web.writes.create` | Served on `res.partner`: one values dict or Odoo's one-element list; returns the new id |
| `models.py:write` | `web.writes.write` | Served on `res.partner`: one values dict applied to every id; returns true |
| `models.py:unlink` | `web.writes.unlink` | Served on `res.partner`; returns true |
| `web/models.py:309 web_unlink` | `web.writes.unlink` | Served; Odoo's per-record FK pinpointing is not ported |
| `models.py:name_create` | `web.writes.nameCreate` | Served: creates `{name}` and returns `[id, display_name]` |
| `models.py:copy` (minimal) | `web.writes.copy` | Served: duplicates writable scalar/many2one fields, optional defaults; no x2many/copy_data semantics |
| `web/models.py:192 web_save` | `web.writes.webSave` | Served: creates when ids is empty, writes otherwise, then projects `web_read(specification)` in the same transaction |
| `web/models.py:2236 onchange` | `web.orm.callModel` | Minimal safe echo: returns `{ value, warning: false }` for known writable scalar/many2one input values; no recomputation |
| `web/models.py:281 web_save_multi` | - | Not served: 400 |
| `web/models.py:234 web_save_offline` | - | Not served: 400 |

The other entries of the client's write-method set (`action_archive`,
`action_unarchive`, `copy`, `toggle_active`, `web_resequence`) stay 400 too.
A write method on a model without a write surface is a 400 naming the model
read-only; on `res.partner` the served methods are create, write, unlink,
web_unlink, web_save and name_create.

## Partner mapping

`web.writes.partner.ts` maps `res.partner` fields to the `Partner` table:
name, email, phone, street, street2, zip (postalCode), city, vat
(taxIdentifier), website, function (jobTitle), lang (language), tz (timezone),
color, type, active and is_company to their scalar columns, and country_id
(countryId), state_id (regionId), parent_id (parentId) and company_id
(companyId) to their foreign keys.

## Verified against Odoo 20
- Values are validated before any SQL: an unknown field, a field that is not
  writable, a wrong scalar type (char/text string, boolean boolean, integer
  integer, selection one of its values) or a bad many2one (false/null clears,
  a number id or `[id, name]` sets, anything else fails) is a 400, never a
  silent drop. x2many values are a 400. Required fields (field metadata
  `required`) must be present on create.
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

## Intentional differences (rewrite)
- The complete-name formula is the simplified parent-complete-name path
  instead of Odoo's `_get_complete_name` (which prefers the commercial
  company name and joins with a comma).
- `is_company` is a plain stored column with a false default here; Odoo
  computes it (and `commercial_partner_id`, `complete_name`) from the parent
  chain, which also propagates to children when a parent changes. The hooks
  only refresh the records written.
- `web_save` does not process pending attachments, `next_id` or the offline
  replay values; its ids, values and specification are the only inputs.

## Gaps
- onchange recomputation: `onchange` echoes sanitized incoming values for known
  writable scalar/many2one fields as `{ value, warning: false }`; it does not
  compute defaults, computed fields, onchange handlers, domain/required changes,
  warnings, or x2many command values. Unknown/x2many/non-writable fields are
  ignored; invalid scalar/many2one values are rejected with 400. Odoo's first call
  also returns the view's field values.
- x2many commands: one2many and many2many values are rejected (400), so no
  create/update/link/unlink/set commands are applied.
- pending attachments in web_save: the `PENDING_ATTACHMENTS_KEY` context
  attachments are neither checked nor bound to the saved record.
- next_id: `web_save` ignores Odoo's optional `next_id` argument.
- web_save_multi and web_save_offline are not served.
- web_unlink's FK pinpointing: a blocked delete surfaces the Prisma error; it
  is not retried record by record to name the blocking model or the blocked
  ids, and no archive suggestion is returned.
- res.users write: only `res.partner` has a write surface; `res.users` (and
  every other allow-listed model) stays read-only.
- Access is coarser than Odoo's: ir.model.access checks and record rules are
  not applied, only the session group policy. Multi-company record rules are
  likewise absent.
- Field-level behavior is partial: no `readonly` enforcement, no computed or
  inverse fields beyond the two partner stored computes, no selection
  validation for selections without an exposed value list (lang, tz), and no
  float/date/datetime writes.

## Unknown
- How Odoo serializes a create recordset over RPC in every client path; the
  rewrite returns the new id, the shape the copied webclient's
  `orm.create` consumes.
- The exact record-rule and company filtering Odoo applies to each write on
  `res.partner`; the rewrite has no record rules to compare.
