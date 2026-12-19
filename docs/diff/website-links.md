# Website links

## Scope

Odoo 20 `website_links` extends `link.tracker` with a website-aware short URL
host and a statistics action, and adds the `WebsiteUrl` controller behind
`/r`, `/website_links/new`, `/website_links/add_code` and
`/website_links/recent_links`. This slice adds the pure behavior in
`packages/addon-website-links`: one root entry point,
`packages/addon-website-links/index.ts`, with `lib/` private. Tests import
only that root file. `.dependency-cruiser.cjs` declares the addon tier order:
`addon-website-links` sits in tier 5, above `addon-website` (tier 4 in the
website wave) and above `link_tracker`'s dependencies `addon-mail` and
`addon-utm` (tier 2). The package imports no addon.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_links/`, `addons/website/`,
`addons/link_tracker/` and `odoo/tools/urls.py`). Line numbers are that
checkout's.

"Ported" means the pure decision is in `addon-website-links` and
unit-tested; it does not mean the ORM wiring, HTTP routes, views, assets or
DML around it are ported.

## Method mapping

### `link.tracker` (`models/link_tracker.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `action_visit_page_statistics` | `11-17` | `visitPageStatisticsAction` | **Ported**: the `ir.actions.act_url` payload with `short_url + '+'` and target `new`. `short_url` itself is the base `link_tracker` compute, and the button/view that calls it are out of scope. The translatable name stays the English source string. |
| `_compute_short_url_host` | `19-25` | `computeShortUrlHost` | **Ported**: no current website falls back to the overridden `super()`; otherwise the current website's base URL when it belongs to `env.company`, else the company's, then `urljoin(base_url, '/r/')`. Verified against both Odoo tests below. |
| `super()._compute_short_url_host` | `link_tracker/models/link_tracker.py:92-95` | `computeShortUrlHost` (no-website branch) | **Ported** for the value: `get_base_url() + '/r/'` by plain concatenation. The recordset loop is the caller's; the base `link_tracker` addon stays out of scope. |
| other `link.tracker` fields and methods | `link_tracker/models/link_tracker.py` | none | **Out of scope**: base `link_tracker` behavior (`short_url`, `code`, `search_or_create`, `recent_links`, …). |

### `WebsiteUrl` controller (`controller/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `create_shorten_url` | `10-13` | `decideShortenUrl` | **Ported** for the validation: a missing `url` or `''` answers `{'error': 'empty_url'}`; every other value is handed on. `search_or_create(...).read()` is the caller's. |
| `shorten_url` | `16-21` | `shortenUrlPageValues` | **Ported** for the payload: the two `has_access('create')` flags, then `**post` (a parameter wins on collision). Access checks and template rendering are the caller's. |
| `add_code` | `24-30` | `planAddCode` | **Ported** for the decision: a code already on the resolved link is returned, otherwise a create with `{code, link_id}`. The searches, create and read are the caller's. The source's duplicate branch calls `.read()` on the `search_count` integer, which would fail at runtime; see Intentional differences. |
| `recent_links` | `33-34` | none | **Out of scope**: delegates to `link.tracker.recent_links` (`link_tracker/models/link_tracker.py:324-333`), which is base `link_tracker` behavior, not this addon's. |
| `statistics_shorten_url` | `37-46` | `decideStatisticsPage` | **Ported** for the decision: a found code renders `website_links.graphs` with the code-creation flag followed by the link values; no code redirects to `/` with `301`. Search, read, access check and rendering are the caller's. |

### Supporting helpers

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `Base.get_base_url` (website extension) | `website/models/ir_model.py:9-47` | `getBaseUrl` | **Ported**: the whole priority chain (website domain, record website, current website, company website, `web.base.url`), including the fall-through for a website with an empty domain. |
| `env.website` | `odoo/orm/environments.py:308-314` | `ShortUrlHostInput.currentWebsite` | **Caller contract**: the context `website_id` resolution is the caller's. |
| `urljoin` | `odoo/tools/urls.py:20-81` | `urlJoin` | **Ported**: base scheme/authority, relative join, matching absolute extras, dot-segment refusal, query/fragment from the extra. The doctest examples are tests. |
| `_contains_dot_segments` | `odoo/tools/urls.py:7-10` | internal to `urlJoin` | **Ported** but private: percent-decodes strictly before checking `.`/`..`. |
| `_is_within_path` | `odoo/tools/urls.py:13-17` | internal to `urlJoin` | **Ported** but private. |

### Frontend, views and data

| Odoo 20 source | Rewrite entry point | Status |
| --- | --- | --- |
| `static/src/interactions/*.js`, `static/src/components/*.js`, `static/src/services/*.js` | none | **Out of scope**: web client and browser behavior (charts, code editor, UTM select menus, clipboard). |
| `static/src/xml/*.xml`, `static/src/css/website_links.css` | none | **Out of scope**: assets. |
| `views/*.xml`, `security/ir.access.csv`, `i18n/*` | none | **Out of scope**: views, menus, access rules and translations. |
| `static/tests/tours/website_links.js`, `tests/test_ui.py` | none | **Out of scope**: browser tour tests. |
| `tests/test_controller.py` | none | **Out of scope**: HTTP routing and the `/r` versus `/ru` language alias. |

## Verified versus unknown

**Verified** by `packages/addon-website-links/tests/` (35 tests across three
files): the two Odoo `link.tracker` scenarios (current website, company
website when they differ, `web.base.url` when no website resolves, and a
second website of the same company), the no-website concatenation, the
company-without-website-domain fall-through, tracker website/company
resolution, the statistics action payload, the `urljoin` doctests and its
dot-segment/absolute-extra/encoding guards, and the controller decisions
(empty URL, page payload merge, code rename plan, statistics render versus
redirect). Expected values are transcribed from the Odoo source and the
named Odoo tests; no differential run against a live Odoo is included.

**Unknown**: ORM compute/store/depends wiring and cache invalidation, the
`short_url` and `code` computes, access rules, translations, QWeb rendering,
HTTP routing and authentication, the JavaScript interactions, and whether
the Odoo `add_code` duplicate branch is reachable (it would raise
`AttributeError`).

## Intentional differences

- Odoo returns translated labels; the port returns the English source
  strings (`Visit Webpage Statistics`) and the caller renders them.
- Odoo raises `ValueError`, `AssertionError` or `UnicodeDecodeError` from
  `urljoin`; the port raises `UrlJoinError` with a stable code
  (`absolute-url`, `dot-segments`, `invalid-encoding`) and the Odoo message
  for the first two.
- `add_code`'s duplicate branch returns `new_code.read()` on an integer in
  Odoo; the port returns the existing code so the caller reads the record.
- Payload keys keep Odoo's snake_case (`can_create_link_tracker`,
  `can_create_link_tracker_code`, `link_id`).
- Odoo's `False` becomes `false` or `null` in TypeScript for empty
  many2one/char values.
- The URL splitter is a focused reimplementation of `urlsplit`/`urlunsplit`:
  it keeps scheme, authority, path, query and fragment but does not strip
  embedded tab/newline/CR the way Python does, and the Python `AssertionError`
  for non-string arguments has no runtime counterpart behind the TypeScript
  types.

## Evidence

`odoo-old/addons/website_links/models/link_tracker.py`,
`controller/main.py`, `tests/test_link_tracker.py`,
`tests/test_controller.py`, `tests/test_ui.py`, `static/src/`,
`odoo-old/addons/website/models/ir_model.py`,
`odoo-old/addons/link_tracker/models/link_tracker.py`,
`odoo-old/odoo/tools/urls.py`,
`odoo-old/odoo/orm/environments.py`, and the tests under
`packages/addon-website-links/tests/`.
