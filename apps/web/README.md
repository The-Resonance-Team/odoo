# @odoo/app-web

The Odoo 20 web client, copied verbatim from `odoo-old/addons/web/static` and
built as a standalone app of the monorepo. The UI source is untouched so the
rendered interface cannot mismatch Odoo; only the data layer is being
rewritten.

## Layout

| Path | Content |
| --- | --- |
| `web/` | Verbatim copy of `addons/web/static/src` (1090 files). Never edit it; changes come from re-copying upstream. |
| `vendor/` | Verbatim copy of `addons/web/static/lib` (OWL, Bootstrap, Luxon, ...) plus `vendor/owl/index.js`, the ESM shim over the classic OWL bundle. |
| `assets/` | Verbatim copy of `addons/web/static/img` and `fonts`. |
| `src/` | The rewrite glue: session bootstrap, XML template registry, API client. |
| `tests/` | Tests of the rewrite glue only. |

## Build

`bun run build` (Vite) resolves the web client's ESM graph through the
`@web/` alias and the OWL shim, and emits `dist/`. `bun run test` runs the
glue tests, and `bun check` typechecks the glue.

The vendored Odoo tree is excluded from the repo formatter and linter
(`.oxfmtrc.json`, `.oxlintrc.json`) because it is copied, not authored here.

### Asset bundles

`build/generate-assets.ts` replays the `assets` dict of the web addon's
`__manifest__.py` (the Odoo checkout's `addons/web/__manifest__.py`, passed
as the optional first argument). Every bundle of the manifest is resolved in
manifest order with Odoo's semantics (`odoo/addons/base/models/ir_asset.py`):

- globs, `('include', bundle)`, `('remove', glob)` and the target directives
  (`after`, `before`, `replace`), with first-copy-wins dedupe: a removed file
  can be appended again later;
- only files copied into this app are replayed: the Odoo path
  `web/static/src/...` maps to `web/...` and `web/static/lib/...` to
  `vendor/...`, and only Odoo's asset extensions are considered;
- `src/generated/assets.json` keeps one classified list per bundle
  (modules, templates, styles, assets) with a per-bundle registry hash.
  `web.assets_backend` is also kept at the top level because the Vite plugin
  and the template registry read it there;
- one entry file per loadable bundle is written: `asset-modules.<bundle>.js`
  (the ESM sources), `asset-classic.<bundle>.js` (the vendored classic
  scripts, loaded as `?url` script tags), `asset-styles.<bundle>.js` plus its
  `.scss` aggregate, and `asset-templates.<bundle>.js`. `asset-bundles.js`
  maps every bundle name to its entries and hash;
- private fragments (`web._assets_*`) and test bundles are listed in
  `assets.json` but get no entry files: Odoo only ever compiles them as part
  of the bundle that includes them.

The output is reproducible: the copied-file scan is sorted, paths are
relative, bundles keep the manifest order and every list is deduplicated.

At runtime `src/core/asset-loader.ts` replaces `assets.loadBundle`
(`@web/core/assets`). The client still decides which bundle it needs (a graph
view asks for `web.assets_backend_lazy`, the calendar for
`web.fullcalendar_lib`, ...), but the bridge imports the local entries in
Odoo's order instead of fetching `/web/bundle/<name>` from a server; classic
scripts load first, as script tags. The frontend and public bundles are
registered the same way, so code navigating to those pages can load them, and
a bundle the manifest does not define keeps Odoo's HTTP loader.

## The new API client

`src/core/network/api-client.ts` replaces Odoo's JSON-RPC transport. It
parses the web client's `rpc(url, params)` calls (`/web/dataset/call_kw/...`
and friends) into a normalized `RpcCall` and dispatches them through the
route registry (`src/core/network/routes.ts`) to the rewrite's REST API
(`apps/api`). `UnmappedRpcError` is raised when no fallback is installed.

### Routed calls

Every call the client makes at boot and on the home menu goes to the API:

| Client call | Route |
| --- | --- |
| `/web/session/get_session_info` | `GET /session` |
| `/web/session/authenticate` | `POST /web/session/authenticate` |
| `/web/session/logout` (fetch) | `POST /web/session/logout` |
| `/web/webclient/translations` (fetch) | `GET /web/webclient/translations` |
| `/web/webclient/version_info` | `POST /web/webclient/version_info` |
| `/web/webclient/load_menus` | `POST /web/webclient/load_menus` |
| `/web/action/load` | `POST /web/action/load` |
| `res.users.has_group` | `POST /web/dataset/call_kw` |
| `web_read`, `web_search_read`, `web_read_group` | `POST /web/dataset/call_kw` |
| `formatted_read_group`, `formatted_read_grouping_sets` | `POST /web/dataset/call_kw` |
| `read_progress_bar`, `web_name_search` | `POST /web/dataset/call_kw` |
| `res.users.action_get`, `get_formview_id`, `get_record_default_action` | `POST /web/dataset/call_kw` |
| `res.lang.get_installed` | `POST /web/dataset/call_kw` |
| `res.currency.get_all_currencies` | `POST /web/dataset/call_kw` |
| `ir.http.lazy_session_info` | `POST /web/dataset/call_kw` |
| `ir.model.display_name_for`, `ir.model.get_available_models` | `POST /web/dataset/call_kw` |
| `read`/`search`/`search_read`/`search_count`/`fields_get`/`name_search`/`get_views` on the API's allow-listed models | `POST /web/dataset/call_kw` |
| `onchange` on the API's allow-listed models | `POST /web/dataset/call_kw` |
| `create`/`write`/`unlink`/`web_unlink`/`name_create`/`web_save` on the API's writable models (`res.partner`) | `POST /web/dataset/call_kw` |

The generic allow-list is mirrored in `routes.ts` (`ROUTED_MODELS`,
`ROUTED_METHODS`, `WRITABLE_MODELS`) and enforced by the API
(`apps/api/src/web/web.models.ts`); model methods with their own route
(`res.users.has_group`, `ir.http.lazy_session_info`, the `ir.model` helpers)
are matched before the generic surface.

### Calls still on the legacy JSON-RPC fallback

`entry.js` installs the bridge with `fallback: true`, so anything without a
route keeps using Odoo's JSON-RPC transport:

- writes on models without a write surface (`create`, `write`, `unlink`,
  `web_save`, ...): only `res.partner` has a write mapping in the API;
- models outside the allow-list: `ir.filters`, `mail.*`,
  `res.users.settings.*`, `product.*`, and every other model;
- reads on an allow-listed model that the dispatcher does not serve, such as
  `ir.attachment.web_create_image_variants` (a model method) or
  `web_read` on `res.partner`;
- model methods the dispatcher does not serve, such as
  `get_property_definition`;
- controller paths, such as `/web/action/run`,
  `/web/action/load_breadcrumbs`, `/web/dataset/call_button/...`,
  `/web/breadcrumb/...` and `/web/static/...`;
- the identity-check flow (`/web/session/identity/check`,
  `/web/session/fingerprint/check`), which the rewrite does not enable.
## Boot compatibility with the rewrite API

The copied client expects Odoo's HTTP bootstrap endpoints, which the rewrite
API does not all serve yet. `src/entry.js` bridges the gaps at boot, each one
documented where it lives:

- `load_menus` is POST in the API but the menu service fetches it with GET;
  the boot preloads it into `odoo.loadMenusPromise`.
- the translations response carries the same (empty) hash as the request, so
  `LocalizationPlugin` never applies its `lang_parameters`; the boot applies
  them instead.
- the first menu opens the `home` client action, which reloads the page
  after its `/web/webclient/version_info` ping; the boot keeps Odoo's redirect
  for deep links but stays at the root URL.
- the API has no company yet, while Odoo's navbar requires one; the session
  mapping carries a placeholder company and an empty user context
  (`src/core/session.ts`).

Still served by nothing: `/web/service-worker.js` (offline mode), so the
browser logs its 404. `/web/image` is served by the API (`apps/api`), and the
dev server proxies it for the `<img>` sources the browser loads directly.

The production build emits a single JS chunk: OWL derives plugin ids from
class names, and per-chunk minification can give two unrelated plugin classes
the same minified name (Vite splits the boot's dynamic imports by default).

## Status and next steps

- [x] Frontend copied verbatim into the monorepo and building with Vite.
- [x] API client transport, RPC parsing, route registry and tests.
- [x] The full module and template list in Odoo's asset order
      (`build/generate-assets.ts` -> `src/generated/`).
- [x] Every manifest bundle resolved (includes, removes, target directives,
      globs), with per-bundle entry files served to the client's asset loader.
- [x] The SCSS bundle in Odoo's order, compiled as one stylesheet.
- [x] Wire `rpc.js` to `ApiClient` and add the session endpoint.
- [x] Populate the route registry for the boot and home-menu calls.
- [ ] Extend the route registry to the remaining model operations.

## Deviations from the verbatim copy

The copied tree is byte-for-byte Odoo 20 except for three build-required
normalizations, each documented where it lives:
- three missing semicolons in `web/views/fields/iframe_wrapper/iframe_wrapper_field.scss`
  (libsass tolerates them, Dart Sass does not);
- the removal of `getImageSrcFromRecordInfo` from the import/re-export of
  `web/views/kanban/kanban_record.js` (the name is never defined; Odoo's
  loader tolerates the missing export, native ESM does not).
