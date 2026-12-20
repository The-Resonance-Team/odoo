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
- `call_kw` answers `res.users.has_group` (role closure), `res.currency.read/search_read`
  and `res.company.read/search_read` with Odoo field names, including each model's
  `_order` default (`res.currency`: `active desc, name`; `res.company`: `sequence, name`).
- `call_kw` also serves the generic `search` method and reads on `res.partner`,
  `ir.model` and `ir.attachment`, plus `ir.model.display_name_for`,
  `ir.model.get_available_models` and `ir.http.lazy_session_info`. `lazy_session_info`
  returns the subset the rewrite can derive (is_demo from the addon registry, the access
  flags, uid, multi_lang); the copied client reads `is_demo` only.

## Intentional differences (rewrite)
- Translation terms: the catalog is empty (English source terms are the only ones the
  rewrite has); `hash` is empty and `multi_lang` is false.
- Menu and action names come from the Json translated-text columns for the requested
  language, falling back to the first available language.
- Currency rates are read without company scope (the seeded database has one company).
- `has_group` is answered for the session user; a client-supplied user id is ignored when
  the request has a session user.
- The ORM dispatcher is public and deliberately limited: any other model method answers
  404 instead of Odoo's full ORM surface.
- `res.partner.display_name` uses the ported pure display-name function; the formatted
  address and the preferred identifier are not projected. `ir.attachment.raw` is filled
  only from `database_data`: an attachment stored in the file store reads as false until
  the API has a storage reader.

## Unknown
- Record rules and multi-company filtering of menus and ORM reads.
- User-specific menu hiding beyond group restrictions.
- The exact Odoo filtering of `ir.model.get_available_models` (transient/abstract and
  access rights) and the full key set of `lazy_session_info`; the rewrite keeps the
  models a properties field can point at and the keys it can derive.
