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

## The new API client

`src/core/network/api-client.ts` replaces Odoo's JSON-RPC transport. It
parses the web client's `rpc(url, params)` calls (`/web/dataset/call_kw/...`
and friends) into a normalized `RpcCall` and dispatches them through a route
registry to the rewrite's REST API (`apps/api`). Unmapped model calls fall
back to the legacy JSON-RPC route until every model operation has a route;
`UnmappedRpcError` is raised when no fallback is installed. Each new API
endpoint is wired by adding one route.
## Boot compatibility with the rewrite API

The copied client expects Odoo's HTTP bootstrap endpoints, which the rewrite
API does not all serve yet. `src/entry.js` bridges the gaps at boot, each one
documented where it lives:

- `load_menus` is POST in the API but the menu service fetches it with GET;
  the boot preloads it into `odoo.loadMenusPromise`.
- the translations response carries the same (empty) hash as the request, so
  `LocalizationPlugin` never applies its `lang_parameters`; the boot applies
  them instead.
- the first menu opens the `home` client action, which waits on
  `/web/webclient/version_info` (not exposed) and reloads the page; the boot
  keeps Odoo's redirect for deep links but stays at the root URL.
- the API has no company yet, while Odoo's navbar requires one; the session
  mapping carries a placeholder company and an empty user context
  (`src/core/session.ts`).

Still served by nothing: `/web/service-worker.js` (offline mode) and
`/web/image` (avatars), so the browser logs those 404s.

The production build emits a single JS chunk: OWL derives plugin ids from
class names, and per-chunk minification can give two unrelated plugin classes
the same minified name (Vite splits the boot's dynamic imports by default).

## Status and next steps

- [x] Frontend copied verbatim into the monorepo and building with Vite.
- [x] API client transport, RPC parsing, route registry and tests.
- [x] The full module and template list in Odoo's asset order
      (`build/generate-assets.ts` -> `src/generated/`).
- [x] The SCSS bundle in Odoo's order, compiled as one stylesheet.
- [ ] Wire `rpc.js` to `ApiClient` and add the session endpoint.
- [ ] Populate the route registry as `apps/api` exposes model operations.
- [ ] Replace the dev session stub with the API session.

## Deviations from the verbatim copy

The copied tree is byte-for-byte Odoo 20 except for three build-required
normalizations, each documented where it lives:
- three missing semicolons in `web/views/fields/iframe_wrapper/iframe_wrapper_field.scss`
  (libsass tolerates them, Dart Sass does not);
- the removal of `getImageSrcFromRecordInfo` from the import/re-export of
  `web/views/kanban/kanban_record.js` (the name is never defined; Odoo's
  loader tolerates the missing export, native ESM does not).
