# Web PWA service worker and static asset paths

Source: Odoo 20 at `67611077d3ee`, `addons/web/controllers/webmanifest.py:87-101`
(`/web/service-worker.js`, `Content-Type: text/javascript`,
`Service-Worker-Allowed: /odoo`) and
`addons/web/static/src/webclient/webclient.js:176` (registration with scope
`/odoo`).

| Surface | Status | Evidence and limits |
| --- | --- | --- |
| `/web/service-worker.js` | Verified | `apps/api/src/web/web.controller.ts:serviceWorker` serves `apps/web/web/service_worker.js` with Odoo's headers; `apps/web/vite.config.ts` proxies the path in dev. |
| `/web/static/src/...` dev assets | Verified for dev | `apps/web/vite.config.ts:odooStaticPaths` maps the copied CSS's `/web/static/src/libs/materialsymbols/*` URLs to `apps/web/web/libs/*` with font MIME types, avoiding the SPA HTML fallback. |
| Browser boot | Verified | With a real local PostgreSQL database and `admin/admin`, the login page and authenticated navbar render in Chrome via `browse`, and the service-worker and font decode console errors are gone. Two `404`s remain for `/web/image/.../avatar_128` because the local database has no avatar attachments; this is missing seed data, not a broken image route. |

The copied `apps/web/web/**` sources remain unchanged. Offline cache behavior
of the service worker and the PWA install flow are not verified in a browser.
