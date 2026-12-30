# Web session and login/logout

Source: `odoo-old/addons/web/models/ir_http.py` (`session_info`),
`odoo-old/addons/web/static/src/core/user.js` (`_makeUser`),
`odoo-old/addons/web/controllers/session.py`, `home.py` (`/web/login`),
`odoo-old/odoo/addons/base/models/res_users.py` and `res_currency.py`.

## Implemented or current

| Area | Odoo 20 | Rewrite | Evidence and status |
| --- | --- | --- | --- |
| Session payload | `ir.http.session_info()` assembles the webclient fields from the ORM, config parameters and the session. | `GET /session` and `GET /web/session/get_session_info` return the same field names (Odoo's snake_case) from Prisma rows, plus the rewrite's `authenticated` and `expires_at`. | `apps/api/src/session/session.info.ts`, `session.types.ts`, `session.info.spec.ts`. Implemented for the fields the copied client reads. |
| Cookie session | Odoo's own server-side session store, `session_id` cookie. | `@nestjs/authentication` opaque 256-bit token in an HttpOnly `__Host-sid` cookie, server-side record with absolute and idle expiry. | `apps/api/src/app.module.ts`, `apps/api/src/session/session.auth.ts`. Sessions live in the `AuthSession` table through a Prisma-backed `SessionStore` (`session.store.ts`, migration `20261218120000_session_store_credentials`): a restart or another instance keeps them. |
| Password | `res.users.password` holds a passlib hash; imported hashes were to be reset. | `UserCredential.password` holds a one-way scrypt hash made by `@nestjs/authentication`'s `PasswordHasher`; the seed sets the dev admin password to `admin` only when absent. | `packages/pkg-db/prisma/models/auth.prisma`, migrations `20261218000000_web_session_password` (the original User column) and `20261218120000_session_store_credentials` (moves it to its own table), `packages/pkg-db/prisma/seed.ts`. The hash is off User, so a user read or serialization cannot return it; imported Odoo hashes are not copied ([approved targets](approved-targets.md): password reset). |
| Login | JSON body `{db, login, password}` on `/web/session/authenticate`; the browser form posts to `/web/login`. | `POST /web/session/authenticate` takes the same body and returns `session_info`; the SPA renders the login form (Odoo's is server QWeb) and calls it through the API client. | `apps/api/src/session/web-session.controller.ts`, `apps/web/src/login.ts`, `apps/web/src/core/network/routes.ts`. `db` is accepted but one database is served (ADR 0007). |
| Logout | `POST /web/session/logout` answers a 303 to `/odoo`. | `POST /web/session/logout` ends the session and answers `200 {"redirect": "/"}`. | Intentional: the SPA navigates itself and reads the target as data. The route path and method match; a `redirect` body field is honoured for same-origin paths only (`new URL` + origin check, so `/\\evil.example` is dropped). |
| Login protection | `res.users._assert_can_auth` delays after failures. | The authenticate route is throttled to 5/min per client (global 100/min) and each wrong password locks the account for a doubling, capped delay, checked before the ~134 MiB scrypt run. Sessions record `UserCredential.version`; a version bump ends older sessions. | `apps/api/src/session/login-attempts.ts`, `session.auth.ts`, `web-session.controller.ts`. The counter is process-local like Odoo's session counter; the IP throttle is the cross-instance limit. |
| Groups and roles | `res.groups` with `implied_ids` | `Role`, `UserRole`, `RoleInheritance`, closed in the API. | `apps/api/src/web/web.groups.ts`, `apps/api/src/session/session.access.ts`. |

## Session propagation on the web RPC dispatcher (wave 90)

- Verified reproduction on the real local API (port 3000, before the change):
  `POST /web/session/authenticate` with the dev admin account returned 200 `uid=1` and a
  session cookie; `GET /web/session/get_session_info` with that cookie returned 200
  `uid=1`; `POST /web/dataset/call_kw` with the same cookie and
  `{model:'res.partner', method:'write', args:[[],{}], kwargs:{}}` returned 403
  `'write access requires an authenticated session'`; `POST /web/session/logout` returned
  200. No business rows changed.
- Odoo 20 reference (`odoo-old` at `67611077d3ee`): `addons/web/controllers/dataset.py:28,34`
  declares both route families `auth="user"`; `addons/web/controllers/session.py:30,36,87`
  declares `get_session_info` `auth='user'`, `authenticate` `auth="none"` and `logout`
  `auth='none'` (it destroys the presented `request.session`).
- Root cause and library evidence: installed `@nestjs/authentication` 1.0.0
  (`dist/guards/authentication.guard.js`, `dist/decorators/current-user.decorator.js`)
  skips every provider on `@Public()` routes, leaving `@CurrentUser()` `null`;
  `@Authenticate({ optional: true })` runs providers, resolves a valid user and session,
  permits no-credential calls with `null` user, and rejects invalid credentials with 401
  (a stale session cookie counts as no credentials in `SessionCookieProvider`).
  Context7 `/nestjs/docs.nestjs.com` queried for `1.0.0` served the current docs with
  exact-version match UNKNOWN; the installed 1.0.0 dist is the version-level evidence.
- Fix: the four `/web/dataset/call_kw[/model/method]` and
  `/web/dataset/call_button[/model/method]` handlers in `apps/api/src/web/web.controller.ts`
  use `@Authenticate({ optional: true })` with `@Can.Anyone()`. Anonymous reads still work,
  anonymous and revoked-session writes are still 403, per-model write policies and ADR 0016
  accounting guards are unchanged, and client-supplied `uid` / context cannot override the
  session identity. Cookie name and attributes, CSRF protection and logout revocation are
  unchanged.
- Sweep of the app: the remaining `@Public()` handlers are health checks,
  `/web/session/authenticate`, `/web/session/logout`, and pure boot/static/version/action
  handlers with no `@CurrentUser()` or `@CurrentSession()`. All other handlers injecting
  user/session already used `@Authenticate({ optional: true })` (load_menus,
  `GET /session`, both `/web/image` routes) or the default authenticated policy
  (`GET /web/session/get_session_info`); no other verified instances of the same root cause.
- Evidence: `apps/api/src/web/web.controller.http.spec.ts` (9 tests / 30 assertions) boots
  the real `AuthenticationModule`, `AuthorizationModule`, `SessionModule` and `WebModule`
  over `NodeAdapter` on loopback with only Prisma rows faked. Red before the decorator change:
  5 failures (all four write route variants plus uid/groups propagation); green after:
  9 pass. It covers valid-session dispatch on all four variants, real `callModel` ->
  `authorizeWriteAccess` write decision, anonymous read allowed, anonymous write denied
  (including a forged context uid), invalid/revoked session write denied, client-supplied
  identity ignored, logout revoking the presented session with unchanged `Set-Cookie`
  attributes, and cross-origin CSRF refusal.
- Gaps: the dispatcher remains intentionally optional-auth for anonymous reads where Odoo
  uses `auth="user"`; `ir.model.access`, record rules, multi-company ACL filtering and global
  policy/ACL behavior are still not implemented and are not claimed fixed. Successful dispatch
  POSTs return Nest's default 201 rather than Odoo's 200. Exact-version semantics of current
  Context7 docs for `@nestjs/authentication` 1.0.0 remain UNKNOWN beyond the installed dist.

### Coordinator runtime verification (2026-12-30)

- With the integrated tree running against migrated local PostgreSQL, a real login
  returned 200 and a session cookie. The same cookie reached `callModel` through all
  four call_kw / call_button route variants (201, `true` for an empty write).
  A contact created through the body route was updated through the URL route,
  read back with its changed name, and deleted through the body route. Anonymous
  reads remained available; anonymous writes, revoked-session writes after logout,
  and a live-cookie cross-origin write each returned 403. Only the captured QA
  contact was removed.
- In real Chrome through `browse`, normal input completed logout and login and
  returned to the navbar. A temporary stored contact action with minimal list/form
  views still rendered only the navbar. The repeatable browser assertion
  `wait_for({text: 'QA Contacts'})` timed out, so contact CRUD through the browser
  is **not verified**.
- Network capture showed successful session, action load, `get_views` and
  `web_search_read` responses; the last contained the two pre-existing partner
  records. Thus the deep link reached the action, view and stored-data read path.
  Console capture repeatedly reported `Missing template: "web.ActionDialog.header"`.
  Read-only inspection of the live template service returned null for both
  `web.ActionDialog.header` and `web.ActionDialog`, while `web.Dialog` was present.
- The unchanged frontend registration code in `apps/web/src/templates-registry.js`
  sends every named `t-inherit` definition to `registerTemplateExtension`, including
  `t-inherit-mode="primary"`. The copied definitions in
  `apps/web/web/webclient/actions/action_dialog.xml` require named primary templates;
  `apps/web/web/core/templates.js` keeps named templates and extensions separate.
  This explains their missing registration and the repeated error-dialog failure.
  The bounded console buffer contained only that repeated error, but the Vite
  runtime log preserved the first failure: `Missing template: "web.ListCogMenu"`
  in `ListController`. Its copied XML also defines a named inherited template
  (`apps/web/web/views/list/list_cog_menu.xml`), which the same registration
  branch misclassifies. This is the verified initial list-render blocker; other
  browser-flow behavior after that blocker is removed remains **unknown**.
- This is a separate frontend-track defect, not a claimed fix in wave 90. No file
  under `apps/web/` was changed. The temporary action and its two views were removed;
  no browser-created contact existed. Browser capture and the test tab were closed.

### Wave 92 frontend template registration (2026-12-30)

This supersedes the frontend blocker recorded above; the historical wave 90
coordinator failures stay intact as the reproduction evidence.

- Pinned rules (`odoo-old` at `67611077d3eee3553491e6e6a8afe5d538dbeb7b`):
  `odoo/addons/base/models/assetsbundle.py:428-466` (`generate_xml_bundle`)
  emits `registerTemplate` for named template blocks, including inherited
  primary ones, and `registerTemplateExtension(inherit_from, ...)` only for
  extension blocks. `assetsbundle.py:469-537` (`xml()`) reads the direct
  children of the `<odoo>` or `<templates>` wrapper, defaults
  `t-inherit-mode` to `primary` when `t-inherit` is present, rejects any
  other mode, allows `t-name` to be absent only for extensions, and raises
  "Template name is missing." otherwise.
  `addons/web/static/src/core/templates.js` (and the copied
  `apps/web/web/core/templates.js`) keeps named templates and extensions in
  separate registries and applies primary inheritance during `getTemplate`;
  `addons/web/static/tests/core/template.test.js:35-57` uses the same
  `inheritMode === "extension"` split. Those client functions were unchanged.
- Root-cause sweep of the copied XML: a Python `ElementTree` audit with the
  pinned `AssetsBundle.xml` rules over all 275 XML files under
  `apps/web/web` found 399 plain named templates, 14 explicit-primary
  inherited templates, 9 default-primary inherited templates, 0 explicit
  extensions and 0 errors (422 named templates total). The old
  `apps/web/src/templates-registry.js` branch sent every `t-inherit` node to
  `registerTemplateExtension`: 23 named primary templates were absent from
  the named registry, including `web.ListCogMenu`, `web.ActionDialog` and
  `web.ActionDialog.header`, matching the wave 90 Chrome errors.
- Fix: `apps/web/src/template-registration.ts` now classifies each direct
  child of the parsed document's wrapper in source order, calls
  `registerTemplate` for named plain/default-primary/explicit-primary blocks
  and `registerTemplateExtension` only for
  `t-inherit-mode="extension"`, skips nested `t-name` content, throws with
  the XML path on invalid mode or missing primary name before dispatching any
  call, and deduplicates per path. `apps/web/src/templates-registry.js`
  passes the real browser `DOMParser` document and
  `@web/core/templates` functions into that seam. Copied XML bytes, source
  ordering, runtime loading, HTTP/session/RPC contracts, styling and
  dependencies are unchanged.
- Regression: `apps/web/tests/template-registration.test.ts` exercises the
  seam used by `templates-registry.js` with unit-only node/sink doubles
  mirroring the exact failing shapes (`web.ListCogMenu` default-primary;
  `web.ActionDialog.header` and `web.ActionDialog` explicit-primary;
  `web.Dialog` plain), named and unnamed explicit extensions, wrapper
  boundary, ordering/idempotency, empty `t-inherit`, invalid mode and
  missing primary names. Red before the semantic fix: 3 pass / 4 fail / 7
  expect() calls. Green after: 7 pass / 0 fail / 17 expect() calls.
- Evidence limit: the unit doubles prove classification only, not browser XML
  parsing or inheritance. The coordinator checked the real browser separately
  below. No complete contact, accounting or global UI parity is claimed.

#### Coordinator browser verification

- Before integration, a fresh stored action `9` with list/form views `3`/`4`
  reproduced the navbar-only result. The same `QA Contacts` assertion timed
  out, and Chrome reported the missing `web.ActionDialog.header`. Live
  `getTemplate` returned null for that name, `web.ActionDialog` and
  `web.ListCogMenu`; `web.Dialog` existed.
- After integration, the same action rendered the two stored partners. All
  four names resolved through the unchanged real `getTemplate`, including its
  DOMParser/XPath inheritance path. This verifies those templates, not every
  modal-action workflow. Only the adapter, its tests and ledgers changed;
  copied XML, copied client code, styling, backend and schema stayed unchanged.
- Normal `browse` input created contact `4` (`Wave92 Browser QA Contact`),
  saved its email, changed it to `wave92-updated@example.invalid`, reloaded
  the form and read the saved value, then deleted the contact through the
  confirmation dialog. Captured `web_save`, `web_read` and `web_unlink` calls
  succeeded (HTTP 201, the existing status difference); `web_search_read`
  returned to the original two partners and PostgreSQL confirmed contact `4`
  was absent. The fixture's `name`/`email` XML fields match the rendered list
  and form; no golden Odoo screenshot or full visual parity is claimed.

Functional coverage (`http://127.0.0.1:8069`; evidence under
`/tmp/opencode/wave92-`, not committed browser data):

| Route/control | Before → after | URL path | Evidence | Width |
| --- | --- | --- | --- | --- |
| Contact list | Navbar only → two stored rows | `/odoo/action-9` → `/odoo/wave92-qa-contacts` | `browser-before.json`, `after-list.png`, `before-after-diff.png` | 1248 |
| New/form/save | No contact → saved contact `4` | `/odoo/wave92-qa-contacts/new` → `/odoo/wave92-qa-contacts/4` | `contact-created.json`, `browser-create-network.json` | 1248 |
| Edit/save/reload | Initial email → saved changed email | `/odoo/wave92-qa-contacts/4` | `contact-updated.json`, `contact-updated.png` | 1248 |
| Delete/confirmation | Contact `4` → absent in list and database | `/odoo/wave92-qa-contacts/4` → `/odoo/wave92-qa-contacts` | `delete-dialog.png`, `browser-delete.json`, `browser-update-delete-network.json` | 1248 |
| Search/empty | Two rows → zero matching data rows | `/odoo/wave92-qa-contacts` | `empty-list.json`, `empty-list.png` | 1248 |
| Narrow list/menu | Desktop layout → narrow list; Home Menu exposes Apps | `/odoo/wave92-qa-contacts` | `isolated-1280.png`, `isolated-768.png`, DevTools menu snapshot | 1280/768 |
| Login/logout | Signed out → session uid `1` → signed out | `/` | `auth-network.json`, `logout.json`; isolated logout used the menu | 1248/768 |
| Error/asset state | Missing-template loop → no observed template/uncaught errors; avatar failures remain | `/odoo/wave92-qa-contacts` | `browser-console.json`, `isolated-audit.json` | 1248/1280/768 |

- Separate clean-context DevTools evidence: a development-server trace measured
  LCP 2184 ms and CLS 0.00, with no CPU/network throttling. INP was not measured;
  this is not a production or field-performance claim. The snapshot Lighthouse
  scores were accessibility 80, best practices 100, SEO 67 and agentic browsing
  0. Its nine failed audits include ARIA roles/attributes, checkbox labels,
  touch targets and missing/invalid metadata endpoints; they remain outside
  this registration fix.
- Known limits: both avatar image paths still return 404 and show broken navbar
  images. After a fresh login on `/`, the User control did not open in this
  run, before or after reload; the earlier contact-page logout and isolated
  logout worked. Final session cleanup used the logout endpoint and confirmed
  `authenticated: false`, `uid: null`. That separate home-menu observation is
  not resolved here. Loading-state timing, other forms/actions and full
  responsive/accessibility behavior remain unverified.
- Cleanup removed only captured action `9` and views `3`/`4`, verified their
  absence and contact `4`'s absence, revoked the QA sessions, stopped captures,
  closed both owned test tabs and stopped the owned API/Vite processes. The
  shared PostgreSQL service and unrelated listeners were left intact.
- Integrated gates passed in order: `bun fmt`, root lint, typecheck (628
  successful tasks, all cached), web tests (89/89), API tests (782/782),
  workspace tests (628 successful tasks, 627 cached), dependency boundaries
  (10,640 modules / 22,982 dependencies) and format check. The remote-cache
  HTTP 402 was a warning, not a test failure; no remote-cache success is claimed.

## Field differences

- `registry_hash`: Odoo HMACs the registry sequence. The rewrite digests the latest change and size of the menu, action, view and role rows; the client keys its caches on it, so it must change when those rows do.
- `is_regular_user`: Odoo excludes "light" users. The rewrite has no light-group tier, so every internal user is regular. `is_admin` is `base.group_erp_manager` or `base.group_system`; the Odoo superuser id special case is not ported.
- `user_settings`: only the stored subset of `res.users.settings` (`{id, user_id}`); a missing row is created on read, as Odoo does. The related settings tables are not formatted.
- `device_salt`: always false; device fingerprint checking is not ported.
- `web_tours`, `tour_enabled`: `[]` and false; the `web_tour` addon is not ported.
- `view_info`: Odoo's default seven view types (list, form, graph, pivot, kanban, calendar, search) with their icons.
- `quick_login`, `active_ids_limit`, `max_file_upload_size`: read from `ConfigurationParameter` with Odoo's defaults (true, 20000, 128 MiB).
- `partner_write_date`: `Partner.updatedAt` in Odoo's SQL datetime format.
- `currencies[].name`: Odoo sends `res.currency.name`. The schema stores that translated name as `Currency.fullName`, so the rewrite sends it and falls back to `code` when it is empty.
- Anonymous callers get Odoo's public-user flags (`is_public` true, no uid) but no name or partner: the rewrite has no `base.public_user` row.
