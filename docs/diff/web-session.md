# Web session and login/logout

Source: `odoo-old/addons/web/models/ir_http.py` (`session_info`),
`odoo-old/addons/web/static/src/core/user.js` (`_makeUser`),
`odoo-old/addons/web/controllers/session.py`, `home.py` (`/web/login`),
`odoo-old/odoo/addons/base/models/res_users.py` and `res_currency.py`.

## Implemented or current

| Area | Odoo 20 | Rewrite | Evidence and status |
| --- | --- | --- | --- |
| Session payload | `ir.http.session_info()` assembles the webclient fields from the ORM, config parameters and the session. | `GET /session` and `GET /web/session/get_session_info` return the same field names (Odoo's snake_case) from Prisma rows, plus the rewrite's `authenticated` and `expires_at`. | `apps/api/src/session/session.info.ts`, `session.types.ts`, `session.info.spec.ts`. Implemented for the fields the copied client reads. |
| Cookie session | Odoo's own server-side session store, `session_id` cookie. | `@nestjs/authentication` opaque 256-bit token in an HttpOnly `__Host-sid` cookie, server-side record with absolute and idle expiry. | `apps/api/src/app.module.ts`, `apps/api/src/session/session.auth.ts`. Storage is the package's in-memory default in development; a Prisma `SessionStore` is not implemented (current gap, not a decision). |
| Password | `res.users.password` holds a passlib hash; imported hashes were to be reset. | `User.password` holds a one-way scrypt hash made by `@nestjs/authentication`'s `PasswordHasher`; the seed sets the dev admin password to `admin` only when empty. | `packages/pkg-db/prisma/models/identity.prisma`, migration `20261218000000_web_session_password`, `packages/pkg-db/prisma/seed.ts`. Imported Odoo hashes are not copied ([approved targets](approved-targets.md): password reset). |
| Login | JSON body `{db, login, password}` on `/web/session/authenticate`; the browser form posts to `/web/login`. | `POST /web/session/authenticate` takes the same body and returns `session_info`; the SPA renders the login form (Odoo's is server QWeb) and calls it through the API client. | `apps/api/src/session/web-session.controller.ts`, `apps/web/src/login.ts`, `apps/web/src/core/network/routes.ts`. `db` is accepted but one database is served (ADR 0007). |
| Logout | `POST /web/session/logout` answers a 303 to `/odoo`. | `POST /web/session/logout` ends the session and answers `200 {"redirect": "/"}`. | Intentional: the SPA navigates itself and reads the target as data. The route path and method match; a `redirect` body field is honoured for same-origin paths only. |
| Groups and roles | `res.groups` with `implied_ids` | `Role`, `UserRole`, `RoleInheritance`, closed in the API. | `apps/api/src/web/web.groups.ts`, `apps/api/src/session/session.access.ts`. |

## Field differences

- `registry_hash`: Odoo HMACs the registry sequence. The rewrite digests the latest change and size of the menu, action, view and role rows; the client keys its caches on it, so it must change when those rows do.
- `is_regular_user`: Odoo excludes "light" users. The rewrite has no light-group tier, so every internal user is regular. `is_admin` is `base.group_erp_manager` or `base.group_system`; the Odoo superuser id special case is not ported.
- `user_settings`: only the stored subset of `res.users.settings` (`{id, user_id}`); a missing row is created on read, as Odoo does. The related settings tables are not formatted.
- `device_salt`: always false; device fingerprint checking is not ported.
- `web_tours`, `tour_enabled`: `[]` and false; the `web_tour` addon is not ported.
- `view_info`: Odoo's default seven view types (list, form, graph, pivot, kanban, calendar, search) with their icons.
- `quick_login`, `active_ids_limit`, `max_file_upload_size`: read from `ConfigurationParameter` with Odoo's defaults (true, 20000, 128 MiB).
- `partner_write_date`: `Partner.updatedAt` in Odoo's SQL datetime format.
- Anonymous callers get Odoo's public-user flags (`is_public` true, no uid) but no name or partner: the rewrite has no `base.public_user` row.
