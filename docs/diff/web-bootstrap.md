# Web client bootstrap

The web client bootstraps through the endpoints in `apps/api/src/web/`. Their Odoo 20
equivalents are `ir.ui.menu.load_menus`, `ir.http._get_translations_for_webclient`,
the action load of `ir.actions.actions`, and `/web/dataset/call_kw`. The copied client in
`apps/web/web` is the reference consumer; the pinned Odoo 20 source is `odoo-old`.

## Verified against Odoo 20
- `load_menus` builds the root pseudo-menu plus every visible menu with its children,
  `appID` (the root ancestor), `actionID` and `xmlid` (`ir_ui_menu.py:load_menus`).
- Menus restricted to groups are filtered by the role closure of the session user
  (direct `res.groups` plus `implied_ids`).
- A menu whose action record is gone is dropped, as Odoo drops it.
- `action/load` returns the action dict for `ir.actions.client` and
  `ir.actions.act_window`, including `views` pairs, `domain` and `context` parsed from the
  stored Python literals when they are JSON, and the action `path`.
- `call_kw` serves the generic read surface on the allow-listed models (`ir.ui.menu`,
  `ir.actions.actions`, `ir.actions.act_window`, `ir.actions.client`, `ir.ui.view`,
  `res.groups`, `res.company`, `res.users`, `res.currency`, `res.lang`): `read`,
  `search_read`, `search_count`, `fields_get`, `name_search` and `get_views`, with Odoo's
  argument positions and kwargs fallbacks (`domain`, `fields`, `offset`, `limit`,
  `order`), field projection and each model's `_order` default (`ir.ui.menu`:
  `sequence, id`; `res.currency`: `active desc, name`; `res.company`: `sequence, name`).
- `call_kw` answers the model-specific boot reads `res.users.has_group` (role closure),
  `res.currency.get_all_currencies` and `res.lang.get_installed`.
- `get_views` returns the stored architecture of each requested
  `[view_id, view_type]` pair (the model's primary view when the id is false), a generated
  default view when no row matches, and the `models` field metadata the client renders with.
- Guards: an unknown model is a 404 naming the allow-list; a write method (`create`,
  `write`, `unlink`, `web_save`, ...) is a 400; an unknown method is a 400 naming the
  read methods; an unknown field, a non-list domain and an unsupported domain operator are
  400s (`web.orm-guards.spec.ts`, `web.orm-read.spec.ts`).

## Intentional differences (rewrite)
- Translation terms: the catalog is empty (English source terms are the only ones the
  rewrite has); `hash` is empty and `multi_lang` is false.
- Menu and action names come from the Json translated-text columns for the requested
  language, falling back to the first available language.
- Currency rates are read without company scope (the seeded database has one company).
- `has_group` is answered for the session user; a client-supplied user id is ignored when
  the request has a session user.
- The model allow-list is fixed: a model outside it is a 404 even though Odoo would serve
  it from its full registry.
- Domains are evaluated in memory over the loaded records with a supported-operator
  subset (`=`, `!=`, `in`, `not in`, `like`, `ilike`, `=like`, `=ilike`, `>`, `>=`,
  `<`, `<=`, prefix `&`, `|`, `!`); an operator Odoo supports but the rewrite does not
  (`child_of`, `parent_of`, ...) is a 400 instead of silently matching nothing.
- Field metadata is the model descriptor's field map: only fields the rewrite serves are
  listed, and any other requested field is a 400 like Odoo's Unknown field error.
- `get_views` does not merge inherited views or postprocess the architecture: the stored
  `arch` of the resolved view (or the generated default view) is served as it is.
- Reads load the model's rows and filter, order and paginate them in memory instead of
  in SQL, and a `read` of a missing id skips it where Odoo raises.
- The ORM dispatcher is public and deliberately limited: it applies no ACLs or record
  rules, and any method outside the served surface answers 400 (or 404 for an unknown
  model) instead of Odoo's full ORM.

## Unknown
- Record rules and multi-company filtering of menus and ORM reads.
- User-specific menu hiding beyond group restrictions.
