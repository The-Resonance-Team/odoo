# HTTP Routing

## Scope

Odoo 20 `http_routing` (Web Routing) is the small bridge addon that upgrades
`ir.http` with slugged URLs, language-prefixed URLs, the multilingual
`_match` flow, frontend error pages, QWeb URL helpers, the frontend language
selection of `res.lang`, and two controllers (`/website/translations` and the
website logout). The Python and JavaScript sources are four model files, one
controller file and a post-init hook under `addons/http_routing/`.

The rewrite's storage already has `res.lang` and routing-adjacent tables in
`pkg-db`; storage is not behavior. This slice adds the pure behavior in
`packages/addon-http-routing`: one root entry point,
`packages/addon-http-routing/index.ts`, with `lib/` private. Tests import only
that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-http-routing` sits in tier 1 because it imports no other addon at all.
Odoo's manifest depends on `web` (the frontend), which is out of scope, and
`http_routing`'s own code is pure over request values. The package declares no
workspace dependency.

Out of scope: views, i18n, static assets (`static/shapes/404.svg`),
controllers and routes, ORM fields and DML, QWeb rendering, request/response
objects, sessions, cookies as state, the router and cache.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/http_routing/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure body is in `addon-http-routing` and unit-tested; it
does not mean the ORM wiring, routing table, request state or rendering around
it are ported. "Ported, verified" means a test in
`packages/addon-http-routing/tests/` asserts it. Odoo's own tests for this
addon assert no pure behavior (see the last table), so verification comes from
the ported tests plus the Odoo expectations transcribed from the source and
from the website tests that exercise these methods.

## Method mapping

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_UNSLUG_RE` | `30` | `unslug` (internal regex) | **Ported, verified**: same pattern, anchored like `re.match`, with Python's `$` also matching before one trailing newline. `tests/slug.test.ts` covers 22 inputs including `foo/bar-2` (no match), `x-007` and `1\n`. |
| `_UNSLUG_ROUTE_PATTERN` | `31` | `UNSLUG_ROUTE_PATTERN` | **Ported, verified**: the werkzeug converter pattern, no capture groups (`tests/slug.test.ts`). |
| `ModelConverter.__init__` | `36-39` | `UNSLUG_ROUTE_PATTERN` | **Ported** for the regex; the `domain` attribute is routing configuration kept by the caller. |
| `ModelConverter.to_python` | `41-46` | `resolveModelId` | **Ported, verified** for the negative-id retry (`abs(id)` when the record does not exist); browsing and `with_context(_converter_value=...)` are the caller (`tests/slug.test.ts`). |
| `rerouting_limit` | `52` | `REROUTING_LIMIT` | **Ported, verified**: 10 (`tests/match.test.ts`). |
| `_slug` | `59-70` | `planSlug` | **Ported, verified**: `slugname-id`, bare id when the slug is empty, error plan for a falsy identifier. Base `_slugify` is an input; the record/tuple value is flattened to identifier and name (`tests/slug.test.ts`). |
| `_unslug` | `73-80` | `unslug` | **Ported, verified** (`tests/slug.test.ts`). |
| `_unslug_url` | `83-91` | `unslugUrl` | **Ported, verified**: replaces the last component only for a truthy id, so `x-0` is untouched (`tests/slug.test.ts`). |
| `_get_converters` | `94-103` | none | **Out of scope**: registering the converter class on the routing map. |
| `_url_localized` | `108-164` | `urlLocalized` | **Ported, verified** for the decision: keep the query string, prefix `lang.url_code` unless default (or forced), skip the prefix for the root path, join the canonical domain, and quote the URL when matching or building failed. Matching, rebuilding the slugged path, model-arg language/prefetch and `keep_query` are the caller (`tests/urls.test.ts`). |
| `_url_lang` | `167-211` | `urlLang` | **Ported, verified**: relative/absolute test, `url_join`, frontend language list, url-code fallback, language insert/replace/remove, query preservation. The request path and the multilang predicate are inputs (`tests/urls.test.ts`). |
| `_url_for` | `214-222` | `urlFor` | **Ported, verified**: delegates to `urlLang` (`tests/urls.test.ts`). |
| `_is_multilang_url` | `225-260` | `isMultilangUrl` | **Ported, verified**: language-prefix stripping, /static/ and /web/ exclusion, unmatched path is multilang, website/multilang/http endpoint rule, resolver error is false. The router is the `EndpointResolver` seam (`tests/urls.test.ts`). |
| `_get_default_lang` | `263-267` | `defaultLangCode` | **Ported, verified**: `ir.default` partner language first, else the first active language; an empty language list returns null instead of raising `StopIteration` (`tests/langs.test.ts`). |
| `get_frontend_session_info` | `270-280` | none | **Gap**: session info, bundle params and request state. `TRANSLATION_URL` records the translation URL it adds. |
| `_get_cached_frontend_translations_hash` | `283-289` | none | **Gap**: depends on the web translation cache (`_get_cached_web_translations_hash`). |
| `get_translation_frontend_modules` | `292-299` | `translationFrontendModules` | **Ported, verified** after the search: appends the installed modules found for a domain that is not always true. The domain evaluation and ORM search are the caller (`tests/metadata.test.ts`). |
| `_get_translation_frontend_modules_domain` | `302-306` | `TRANSLATION_FRONTEND_MODULES_DOMAIN` | **Ported, verified**: empty list (`tests/metadata.test.ts`). |
| `_get_translation_frontend_modules_name` | `309-313` | `TRANSLATION_FRONTEND_MODULES` | **Ported, verified**: `['web']` (`tests/metadata.test.ts`). |
| `get_nearest_lang` | `316-330` | `nearestLang` | **Ported, verified**: exact, first short-code prefix in frontend order, null for empty/none/no match (`tests/langs.test.ts`). |
| `_match` | `337-494` | `planLangMatch`, `planRematch` | **Ported, verified** for steps 1-9: non-frontend early return, double-slash merge, nearest language from URL/cookie/context/default, bot and POST exceptions, the 303 redirects for missing/default language, the 301 redirects for aliases and the trailing-slash homepage, the rewrite of a valid language, and the frontend 404 on re-match. The request object, router, cookies, redirect responses and `_auth_method_public` are the caller (`tests/match.test.ts`). |
| `_pre_dispatch` | `497-527` | `planSlugRedirect` | **Ported, verified**: GET/HEAD only, unquote both paths, redirect (301) when the built slug differs, prefix a non-default language, keep the query. The `<model(...)>:` arg context update is out of scope (`tests/dispatch.test.ts`). |
| `_frontend_pre_dispatch` | `529-536` | `planFrontendDispatch` | **Ported, verified**: context language always, `frontend_lang` cookie only when it differs (`tests/dispatch.test.ts`). |
| `_get_exception_code_values` | `539-567` | `exceptionCodeValues` | **Ported, verified** for the code decision: 500 default, UserError `http_status`, HTTPException code, QWeb exception value, and 404 -> 500 when the QWeb error has a path. The Python exception/traceback values and the status-text table are the caller's (`tests/errors.test.ts`). |
| `_get_values_500_error` | `570-572` | none | **Gap**: puts the `ir.ui.view` recordset in the rendering values. |
| `_get_error_html` | `575-581` | `errorTemplateName`, `errorFallbackTemplateName` | **Ported, verified** for the template names (`http_routing.<code>`, 4xx fallback); rendering stays with the caller (`tests/errors.test.ts`). |
| `_handle_error` | `584-621` | `shouldHandleFrontendError`, `HTTP_ERROR_TEMPLATE`, `HTTP_ERROR_FALLBACK_CODE` | **Ported, verified** for the frontend/HTTPException gate and the last-resort template/code; the response orchestration, fallback serving, rollback and debug setup are a **Gap** (`tests/errors.test.ts`). |
| `url_rewrite` | `629-644` | `urlRewrite` | **Ported, verified**: POST then GET on MethodNotAllowed, RequestRedirect recursion with the seven-character scheme slice, NotFound keeps the path, endpoint selection. The router is the `RewriteMatcher` seam and the ORM cache is the caller's (`tests/rewrite.test.ts`). |

### `ir.qweb` (`models/ir_qweb.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_environment` | `9-15` | `HTTP_QWEB_HELPERS` | **Ported, verified**: the ordered value-name -> `ir.http` method map (`slug`, `unslug_url`, `url_for`, `url_localized`); the QWeb environment stays with the caller (`tests/metadata.test.ts`). |

### `res.lang` (`models/res_lang.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_frontend` | `10-13` | `frontendLangs` | **Ported, verified**: active languages keyed by code, preserving the caller's active-language order. `_get_active_by('code')`, `LangData` and `LangDataDict` are ORM/cache behavior kept by the caller (`tests/langs.test.ts`). |

### Controllers and hook (`controllers/main.py`, `__init__.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `Routing.get_website_translations` | `controllers/main.py:13-17` | `appendTranslationModules` | **Out of scope** as a route; its pure `mods.split(',')` merge is **Ported, verified** (`tests/metadata.test.ts`). |
| `SessionWebsite.logout` | `controllers/main.py:24-25` | none | **Out of scope**: a route wrapper around the session logout. |
| `_post_init_hook` | `__init__.py:9-12` | none | **Gap**: flips `request.is_frontend` flags on install. |

### Odoo tests

| Odoo 20 test | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `MockRequest` harness | `tests/common.py:15-126` | none | **Out of scope**: builds a mocked request; the port's entry points take its values directly. |
| `TestFormCreate.test_create_res_lang` | `tests/test_res_lang.py:7-14` | none | **Gap**: a `Form` create of `res.lang` (ORM/storage). It asserts no pure behavior to port. |

## Gaps

- `get_frontend_session_info` and `_get_cached_frontend_translations_hash`:
  session info, bundle params, request state and the web translation cache.
- `_get_values_500_error`, `_handle_error`: HTTP response orchestration,
  fallback page serving, rollback, debug setup and QWeb rendering.
- `ModelConverter` registration in `_get_converters` and the routing map.
- `_post_init_hook`: request flags at install time.
- `res.lang._get_frontend`'s ORM cache behind `_get_active_by('code')`;
  the port takes the active languages.
- Both controllers as routes, and all views, i18n and static assets.

## Verified versus unknown

**Verified** by `packages/addon-http-routing/tests/` (115 tests across eight
files): the slug regex cases, url rewriting, slug plans and negative-id retry
(`slug.test.ts`); nearest/default language selection, frontend lang indexing,
url-code maps and url-code fallback (`langs.test.ts`); multilang endpoint
decisions, the `[lang]` Odoo expectation
(`addons/website/tests/test_lang_url.py:30-32`), language insert/remove/replace
and query preservation, and localized URL prefix/query/domain/quoting
(`urls.test.ts`); every branch of the multilingual `_match` plan
(`match.test.ts`); the pre-dispatch slug redirect and frontend cookie
(`dispatch.test.ts`); exception code selection and template names
(`errors.test.ts`); the `url_rewrite` control flow (`rewrite.test.ts`); and the
QWeb helper list plus translation module lists (`metadata.test.ts`). Expected
values are transcribed from the Odoo source (the slug cases were checked by
running Odoo's own regex); no differential run against a live Odoo is
included.

**Unknown**: ORM compute/store and dependencies; the real routing table and
werkzeug rule building; request/session/cookie state; response headers and
redirect encoding; translations and the QWeb environment; the translation
cache; access rights; and everything in the out-of-scope list.

## Intentional differences

- Odoo's `False` is `null`/`false` in the port; `LangData` records become
  plain `{ code, urlCode }` values and recordsets become plain values.
- Errors are returned as plans instead of raised: `planSlug` returns an
  `error` plan, and a failed re-match is `notFoundFrontend` (the caller
  raises the 404).
- `_slug`'s `ValueError` interpolates the record or tuple; the port names the
  identifier it was given.
- `_get_default_lang` with no active language returns `null`; Odoo's
  `next(iter(...))` raises `StopIteration`.
- `_match` falls back to the language code when the chosen language has no
  url_code; Odoo interpolates `False` into the redirect URL.
- `url_rewrite` keeps Odoo's exact `[7:]` slice on a redirect URL, so the host
  survives the "remove scheme" step; the quirk is preserved, not fixed.
- The HTTP status text table and the Python traceback are caller-provided;
  `exceptionCodeValues` ports the code decision and the values Odoo derives.
- `unslug` uses JS `Number`, so ids beyond 2^53 lose precision; Python ints do
  not.

## Evidence

`odoo-old/addons/http_routing/models/ir_http.py`,
`odoo-old/addons/http_routing/models/ir_qweb.py`,
`odoo-old/addons/http_routing/models/res_lang.py`,
`odoo-old/addons/http_routing/controllers/main.py`,
`odoo-old/addons/http_routing/__init__.py`,
`odoo-old/addons/http_routing/tests/common.py`,
`odoo-old/addons/http_routing/tests/test_res_lang.py`,
`odoo-old/addons/website/tests/test_lang_url.py`,
`odoo-old/addons/test_website/tests/test_is_multilang.py`,
`odoo-old/odoo/addons/base/models/res_lang.py` (LangData, `_get_active_by`),
`odoo-old/odoo/_monkeypatches/werkzeug.py` (url_join, url_quote_plus),
`odoo-old/odoo/tools/urls.py`,
and the tests under `packages/addon-http-routing/tests/`.
