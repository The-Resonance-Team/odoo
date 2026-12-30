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
- `web_read(specification)` projects each record per specification (id always included),
  keeps Odoo's id-only shortcut, and resolves a many2one `fields` sub-spec from the
  stored `[id, display_name]` pair (`addons/web/models/models.py:362`).
  For `sale.order`, [nested line fields](sale-order.md#nested-sales-order-line-reads-wave-98)
  return records in both `web_read` and `web_search_read`. An empty relation
  configuration keeps the id list.
- `web_search_read(domain, specification, offset, limit, order, count_limit)` searches,
  orders, pages and projects like Odoo, and computes `length` with Odoo's algorithm:
  an empty page is length 0; a full page counts the domain (capped by `count_limit`);
  a partial page reports `offset + len` (`addons/web/models/models.py:130` and
  `_format_web_search_read_results`).
- `web_read_group(domain, groupby, aggregates, limit, offset, order, ...)` groups the
  matching records in memory and formats each group like `_web_read_group_format`:
  the groupby value (many2one as `[id, display_name]`, date granularities as
  `[bucket_start, label]`), the aggregate values (`__count` always added), and
  `__extra_domain` (the group condition; date ranges as `>=`/`<`). Group order follows
  `_get_read_group_order` (order terms for groupby or aggregate specs, then the remaining
  groupby fields ascending, NULLS LAST ascending as Postgres), and `length` follows
  `_formatted_read_group_with_length`. Opened groups are unfolded like `_open_groups`:
  `__records` is a `web_read` of the group records ordered by the remaining order terms,
  `__groups` recurses into the next groupby level, `opening_info` `folded`/`offset`/`limit`/
  `progressbar_domain`/`groups` are honoured, an offset past `__count` resets to 0 with
  `__offset`, and `auto_unfold` opens the first groups (max 10, or
  `max_number_opened_groups`). `groupby_read_specification` adds `__values` from the
  related allow-listed model (`addons/web/models/models.py:614, 851, 1397`).
- `formatted_read_group(domain, groupby, aggregates, having, offset, limit, order)`
  formats every groupby level in one pass (values per level, the combined
  `__extra_domain`, the aggregates), filters with the `having` domain on aggregate
  values, then pages; `formatted_read_grouping_sets` returns one such list per grouping
  set (`addons/web/models/models.py:1069, 969`).
- `/web/image/<model>/<id>/<field>[/<filename>]` serves a record's binary field from its
  `ir.attachment`, like `content_image` (`addons/web/controllers/binary.py:186`) and
  `ir.binary._find_record`: the attachment is looked up by `res_model`/`res_id`/`res_field`
  (limit 1, `id desc`), and `ir.attachment/<id>/raw` (or `datas`) reads the attachment
  itself. The bytes come from `database_data` when present, else from the file store by
  `stored_filename` (`ir_attachment.py:_file_read`, `_storage`). The headers are Odoo's:
  `Content-Type` from the stored mimetype (sniffed when absent), an inline
  `Content-Disposition`, `ETag` from the checksum, `Last-Modified`, and Werkzeug's
  `Cache-Control` (`no-cache`, plus `private` for a non-public attachment; one year and
  `immutable` for a `unique` url). `ir.attachment._can_return_content` is followed: a
  public attachment is readable without a session, a valid `access_token` stands in for
  one, and every other attachment needs a session; a missing attachment or byte source
  is a 404. Both Odoo route spellings are served: the path form and the query form
  (`/web/image?model=&id=&field=`, with `ir.attachment`, `raw` and no id as defaults).
- `read_progress_bar(domain, group_by, progress_bar)` counts each progress state per
  group column with the same keys the kanban client matches against
  `formatted_read_group` (Python `str()` of the group value: m2o ids, capitalized
  booleans, date bucket starts); states outside the colors dict are ignored
  (`addons/web/models/models.py:1632`).
- `res.users.action_get` loads `base.action_res_users_my` by xmlid through the action
  loader; `get_formview_id` is the default `False` and `get_record_default_action`
  returns the current-record form action (`res_users.py:833`, `ir_ui_view.py:3296`).
- Every search-like method applies Odoo's implicit active filter
  (`_search`, `odoo/orm/models.py:4868`): inactive records are hidden when the
  model has an `active` field, unless `context.active_test` is false or the domain
  already conditions on `active`. Reads by id are not filtered.
- `web_name_search(name, domain, operator, limit, specification)` runs `name_search`
  and reads the matched records per specification, adding `__formatted_display_name`
  when `display_name` is requested (`addons/web/models/models.py:60-124`). The domain
  from the client's kwargs is honoured by `name_search` too (`kwargs.domain`).

## Intentional differences (rewrite)
- Translation terms: the catalog is empty (English source terms are the only ones the
  rewrite has); `hash` is empty and `multi_lang` is false.
- Menu and action names come from the Json translated-text columns for the requested
  language, falling back to the first available language.
- Currency rates are read without company scope (the seeded database has one company).
- `has_group` is answered for the session user; a client-supplied user id is ignored when
  the request has a session user.
- The ORM dispatcher uses optional authentication and is deliberately limited: any other
  model method answers 404 instead of Odoo's full ORM surface. Odoo 20 declares
  `/web/dataset/call_kw` and `/web/dataset/call_button` `auth="user"`
  (`odoo-old/addons/web/controllers/dataset.py:28,34` at `67611077d3ee`), but the rewrite
  keeps anonymous reads working (the login page and copied client boot reads) and relies on
  `web.writes.policy.ts` to deny writes without a session; see
  [Web session and login/logout](web-session.md).
- `res.partner.display_name` uses the ported pure display-name function; the formatted
  address and the preferred identifier are not projected. `ir.attachment.raw` is still
  filled only from `database_data`: a file-store attachment reads as false through the
  ORM surface, while `/web/image` reads it from the bucket.
- `/web/image` has no placeholder image: Odoo falls back to `web.image_placeholder` (and
  redirects a url attachment) when the record or bytes are missing, the rewrite answers
  404. Width x height variants are not parsed or resized: `300x300` is treated as the
  optional filename segment. Only the `/<model>/<id>/<field>[/<filename>]` form is
  served; Odoo's xmlid, bare-id and `?model=&id=&field=` forms are not.
- `/web/image` access is coarser than Odoo's: any session user may read a non-public
  attachment, where Odoo also applies record rules (and portal users get a read check on
  the linked record). The public flag and the access token are honoured.
- The file store is the S3/R2 bucket through Bun's S3 client; Odoo's default is a local
  filestore selected by `ir_attachment.location`. `stored_filename` is used unchanged as
  the object key.
- `web_read`/`web_search_read` nested many2one specifications are served only for `id`
  and `display_name`; asking for other co-model fields is a 400 instead of a co-model
  read. `sale.order.order_line` supports [ordered line expansion](sale-order.md#nested-sales-line-ordering-and-expansion-wave-99)
  by id or sequence. A per-parent limit keeps trailing id objects with `fields`;
  without `fields` all ids remain numeric. Invalid orders, invalid limits and
  explicit relation context return 400. [Wave 99 checks](sale-order.md#independent-wave-99-verification-2026-12-30)
  confirmed that the client's default limit of 40 applies separately to each
  order. Other one2many, many2many and properties fields have no general
  nested projection support.
- `web_search_read` evaluates domains in memory over the model's loaded records, like
  the other search methods; it is not a database query.
- `web_read_group` has no `__fold` (no allow-listed model exposes a comodel fold name),
  no group_expand (empty kanban columns) and no fill_temporal; a date groupby buckets in
  UTC (Odoo buckets in the user timezone) and its label is assembled in English only;
  dotted groupby paths and aggregates on relational columns beyond `array_agg` ids are
  not served. `__values` is served only when the grouped relation is an allow-listed
  model. `formatted_read_group` has the same date, fold, expand and temporal limits;
  its groups are computed in memory per grouping set, not in one SQL query.
- `action_get` returns the webclient action dict (the subset the action service
  reads), not Odoo's `read()[0]` of every stored column; no addon overrides
  `get_formview_id`, so it is always `False` and `get_record_default_action` always
  opens the plain form view.

## HTTP dispatcher session propagation (wave 90)

- Reproduction on the real local API (port 3000, before the fix): `POST /web/session/authenticate`
  returned 200 `uid=1` with a `__Host-sid` cookie; `GET /web/session/get_session_info` with that
  cookie returned 200 `uid=1`; `POST /web/dataset/call_kw` with the same cookie and
  `{model:'res.partner', method:'write', args:[[],{}], kwargs:{}}` returned 403
  `'write access requires an authenticated session'`; `POST /web/session/logout` returned 200.
  No business rows changed.
- Root cause: `@Public()` in installed `@nestjs/authentication` 1.0.0 skips all credential
  providers, so `@CurrentUser()` is `null` even with a valid cookie.
  `@Authenticate({ optional: true })` runs providers, resolves a valid session user and still
  permits no-credential reads. Verified in
  `apps/api/node_modules/@nestjs/authentication/dist/guards/authentication.guard.js` and
  `decorators/current-user.decorator.js`; Context7 `/nestjs/docs.nestjs.com` queried for 1.0.0
  served current docs with exact-version match UNKNOWN (same semantics).
- Fix: the four `/web/dataset/call_kw[/model/method]` and
  `/web/dataset/call_button[/model/method]` handlers in `apps/api/src/web/web.controller.ts` now
  use `@Authenticate({ optional: true })` with `@Can.Anyone()`; cookies, CSRF protection and
  security attributes are unchanged. Permanent HTTP regression:
  `apps/api/src/web/web.controller.http.spec.ts` (9 tests / 30 assertions) boots the real
  `AuthenticationModule`, `AuthorizationModule`, `SessionModule`, `WebModule`, guards,
  providers, store, controllers and `callModel` write policy over `NodeAdapter` on loopback
  with fake Prisma rows; it was red (5 failures: four valid-session write routes and
  uid/groups propagation) before the decorator change and green after. Successful dispatch
  POSTs return Nest's default 201, not Odoo's 200.

## Runtime XML template registration (wave 92)

- Odoo compiles XML assets into `registerTemplate` and
  `registerTemplateExtension` calls at build time
  (`odoo/addons/base/models/assetsbundle.py:428-537` at `67611077d3ee`).
  The rewrite imports the copied XML raw in asset order and registers it in
  the browser through `apps/web/src/templates-registry.js` and
  `apps/web/src/template-registration.ts`, preserving the copied bytes.
- Classification now matches `AssetsBundle.xml`: only direct children of the
  XML wrapper are template blocks; `t-inherit-mode` defaults to `primary`
  when `t-inherit` is present; only explicit `t-inherit-mode="extension"`
  uses `registerTemplateExtension`; invalid modes and missing primary names
  throw with the source path. Registration order and per-file idempotency are
  kept; named primary inheritance is resolved by the unchanged copied
  `apps/web/web/core/templates.js`.
- Unit seam evidence and red/green counts are recorded in
  [Web session and login/logout](web-session.md#coordinator-browser-verification).
  Separate coordinator Chrome checks verified real `getTemplate` resolution
  for `web.ListCogMenu`, `web.ActionDialog`, `web.ActionDialog.header` and
  `web.Dialog`, then contact list/form create, edit, reload/read and delete.
  The same ledger records the coverage matrix, clean-context 1280/768px audit,
  avatar 404s, fresh-login home User-menu observation and cleanup. These are
  bounded fixture results, not full UI, modal-action or accessibility parity.

## Unknown
- Record rules and multi-company filtering of menus and ORM reads.
- User-specific menu hiding beyond group restrictions.
- The exact Odoo filtering of `ir.model.get_available_models` (transient/abstract and
  access rights) and the full key set of `lazy_session_info`; the rewrite keeps the
  models a properties field can point at and the keys it can derive.
- How an existing filestore maps into the bucket: no migration of `store_fname` files is
  provided, and the object key is assumed to be `stored_filename` as stored.
