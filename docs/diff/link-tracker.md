# Link tracker

## Scope

Odoo 20 `link_tracker` shortens URLs into `/r/<code>` links, counts clicks and
injects UTMs, and extends `mail.render.mixin` and `utm.campaign`. The Python
side is `models/link_tracker.py`, `models/mail_render_mixin.py`, `models/utm.py`,
`tools/html.py` and `controller/main.py`; the addon ships no JavaScript.

This slice adds the pure behavior in `packages/addon-link-tracker`: one root
entry point, `packages/addon-link-tracker/index.ts`, with `lib/` private. Tests
import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-link-tracker` sits in tier 3, above `addon-utm` and `addon-mail` (tier 2),
matching the manifest dependencies `utm` and `mail`. The package declares one
workspace dependency, `@odoo/addon-utm`, and reuses its `TRACKING_FIELDS` for the
UTM parameter order in the redirect compute and for the create defaults. The
`odoo/tools/mail.py` helpers this slice needs (`TEXT_URL_REGEX`,
`text_url_replace`, `validate_url`) are not exported by `addon-mail`, so they
are re-expressed in this package's `lib/`; `is_html_empty` stays with the
caller.

Out of scope: views, security, i18n, static assets, the controller route
itself, and ORM/DML.

Odoo references are the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/link_tracker/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-link-tracker` and unit-tested; it
does not mean the ORM wiring, SQL, access rules or DML around it are ported.

## Method mapping

### `link.tracker` values and computes (`models/link_tracker.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `LINK_TRACKER_UNIQUE_FIELDS` | `16` | `LINK_TRACKER_UNIQUE_FIELDS` | **Ported**: the six field names in source order, used by the key and unicity helpers. |
| `LINK_TRACKER_MIN_CODE_LENGTH` | `20` | `LINK_TRACKER_MIN_CODE_LENGTH` | **Ported**: the initial code length, 3. |
| model fields | `33-52` | none | **Storage only**: columns, relations and `ondelete` belong to `pkg-db`; no ORM fields are ported. |
| `_search_short_url` | `55-67` | `shortUrlSearchCodes` | **Ported, verified** for a full short URL, a bare code, a list value and the NotImplemented case (`url.test.ts`, from `test_search_short_url`). The domain and ORM search are the caller's. |
| `_compute_absolute_url` | `69-76` | `absoluteUrl` | **Ported, verified** for a URL with a scheme and one joined to the base URL (`url.test.ts`, `test_absolute_url`). |
| `_compute_count` | `78-87` | `countsForRecordIds` | **Ported, verified** for count alignment and the 0 fallback (`click.test.ts`). The `_read_group` is the caller's. |
| `_compute_short_url` | `89-95` | `shortUrl` | **Ported, verified** for a normal code, an empty code and the invalid-code UserError message (`url.test.ts`). |
| `_compute_short_url_host` | `97-99` | `shortUrlHost` | **Ported, verified**: base URL plus `/r/` (`url.test.ts`). |
| `_compute_code`, `_inverse_code` | `101-112` | `latestCodeRecord` | **Ported, verified** for the newest-code selection (by id, as `order='id DESC', limit=1`) in `link-tracker.test.ts`. Both searches, `ensure_one` and the write are the caller's. |
| `_compute_redirected_url` | `114-146` | `computeRedirectedUrl` | **Ported, verified** for UTM injection, external-host suppression under `link_tracker.no_external_tracking`, the local and relative URL branches, percent-encoding of `...`, `quote_plus` values and replacement of an existing tracking key (`redirect.test.ts`, `test_no_external_tracking` and `test_url_encoding`). |
| `_get_title_from_url` | `148-154` | `titleFromPreview` | **Ported, verified** for the `og_title` choice and the URL fallback (`link-tracker.test.ts`). The HTTP link preview fetch is a Gap. |
| `_check_unicity` | `156-194` | `trackerUniqueKey`, `planUnicityCheck` | **Ported, verified** for the shared empty/False label key, repeated combinations and the English error lines (`link-tracker.test.ts`, `test_constraint`). The search domain and UserError raise are the caller's. |
| `create` | `196-226` | `planTrackerCreate` | **Ported, verified** for scheme prefixing, title fallback and resolver, keeping given UTM values, forcing absent ones to False, `?`/`#` refusal and the missing-URL error (`link-tracker.test.ts`, `test_create` and `test_no_loop`). The insert and random code creation are the caller's. |
| `search_or_create` | `228-291` | `trackerKey`, `trackerKeyDomain`, `planSearchOrCreate`, `planTrackerCreations`, `resolveSearchOrCreate`, `searchOrCreateTrackers` | **Ported, verified** against the whole `test_search_or_create` scenario through an in-memory store: find, create, input order, duplicates, label differences, title fallback and UTM reference (`search-or-create.test.ts`). The joined `?`/`#` error and missing-URL error are verified too. ORM search/create are a `TrackerStore`. |
| `convert_links` | `293-295` | none | **Out of scope**: raises `NotImplementedError`; the implementation lives in `mail.render.mixin` and is covered by the mail render ports. |
| `_convert_links_text` | `297-298` | none | **Out of scope**: same move to `mail.render.mixin`. |
| `action_download_qrcode` | `300-308` | `qrcodeDownloadUrl` | **Ported, verified** for the barcode report URL with `quote_plus` (`url.test.ts`). The action dictionary is UI. |
| `action_view_statistics` | `310-314` | none | **Out of scope**: UI action and context. |
| `action_visit_page` | `316-322` | none | **Out of scope**: UI action dictionary. |
| `recent_links` | `324-333` | `planRecentLinks` | **Ported, verified** for the three filters' domains, orders and limits and for the error (`link-tracker.test.ts`). `search_read` is the caller's; the `{'Error': ...}` dictionary becomes a typed error result. |
| `get_url_from_code` | `335-342` | none | **Gap**: needs the sudo code search, the link lookup and its `redirected_url`; returns None for an unknown code. |

### `link.tracker.code` (`models/link_tracker.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields and `unique(code)` constraint | `350-356` | none | **Storage only**: columns and the unique index belong to `pkg-db`. |
| `_get_random_code_strings` | `358-371` | `getRandomCodeStrings` | **Ported, verified** for the minimum length, growth on duplicate propositions and growth on an existing code (`codes.test.ts`). Randomness and the uniqueness search are a `RandomCodeSource`. |

### `link.tracker.click` (`models/link_tracker.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields (`campaign_id`, `link_id`, `ip`, `country_id`) | `378-385` | none | **Storage only**; the field names are the input of `prepareClickValues`. |
| `_prepare_click_values_from_route` | `387-391` | `prepareClickValues` | **Ported, verified** for field filtering, `country_code` resolution, an existing `country_id` and an unknown code (`click.test.ts`). The `res.country` search is the caller's. |
| `add_click` | `393-404` | none | **Gap**: the code search, link id resolution and click create. |

### `utm.campaign` extension (`models/utm.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `click_count` field | `11` | none | **Storage/UI**: computed field declaration. |
| `_compute_clicks_count` | `13-21` | `countsForRecordIds` | **Ported, verified** with the shared read_group aggregation (`click.test.ts`). The `_read_group` is the caller's. |

### `mail.render.mixin` extension (`models/mail_render_mixin.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_shorten_links` | `23-69` | `findLinksWithUrlsAndLabels`, `planShortenLinks` | **Partially ported, verified** for link discovery, the skip rules, media labels, the `_should_track_node` filter and the short-URL assignment per node (`html.test.ts`). The lxml parse/serialize, `Markup` preservation and `search_or_create` are the caller's; see Gaps. |
| `_should_track_node` | `71-73` | `ShortenLinksOptions.shouldTrackNode` | **Ported** as the default-true filter; a caller overrides it. |
| `_shorten_links_text` | `76-102` | `findTextUrls`, `shouldShortenTextUrl`, `textUrlReplace`, `planShortenLinksText`, `htmlUnescape` | **Ported, verified** for distinct URLs, the shortened/unsubscribe/blacklist skips, unescaping before create, replacing only complete URLs and the no-short-URL case (`text-links.test.ts`, from `test_shorten_links_text_including_base_url` and `test_shorten_blacklisted_links`). `search_or_create` and the base URL config are the caller's. The full HTML5 named-entity table is a Gap. |

### HTML tools (`tools/html.py`)

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `MAX_LABEL_LENGTH` | `8` | `MAX_LABEL_LENGTH` | **Ported**: 40. |
| `find_links_with_urls_and_labels` | `11-45` | `findLinksWithUrlsAndLabels` | **Ported, verified** for anchor text, relative hrefs, media labels, missing href, all three skip options and label truncation (`html.test.ts`, from `test_shorten_links`). lxml parsing is the caller's; the port takes a plain element tree. |
| `_get_label_from_elements` | `48-64` | `getLabelFromElements` | **Ported, verified** for alt text over file name, the empty image, comments, non-hack paragraphs and the recursive Outlook hack (`html.test.ts`). |

### Controller (`controller/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `full_url_redirect` | `13-25` | `shouldTrackClick` | **Ported, verified** for the click-counting decision: a link-preview header or a bot skips the click, an empty header does not (`click.test.ts`, `test_no_preview_tracking`). The click create, code lookup, `NotFound` and 301 redirect are the caller's. |

## Gaps

- **Storage and ORM**: the `link.tracker`, `link.tracker.code` and
  `link.tracker.click` tables, indexes, SQL constraint and cascade rules, the
  computed/inverse/depends wiring, and every search, create, write and browse.
- **Controllers**: the `/r/<code>` route, the click create, the redirect and
  `NotFound` stay with the caller; only the counting decision is ported.
- **HTML parsing and serialization**: `_shorten_links` takes its tree from
  lxml and serializes it back with `method="xml"`, preserving
  `markupsafe.Markup`. The port works on a plain `HtmlElement` tree and does not
  reproduce lxml's parser or serializer.
- **Link preview**: `_get_title_from_url` performs an HTTP preview request
  (`link_preview.get_link_preview_from_url`); the port only chooses between
  `og_title` and the URL.
- **HTML entities**: `htmlUnescape` covers numeric references and the common
  named entities, not the full HTML5 table; `planShortenLinksText` accepts a
  caller decoder.
- **Random codes and click/country lookups**: randomness, the code uniqueness
  search and the `res.country` search are caller-supplied.
- **`get_url_from_code`, `add_click`, `action_view_statistics` and
  `action_visit_page`**: no pure decision beyond what is ported (a lookup, a
  create, UI dictionaries).
- **Views, security, i18n and assets**: not ported.
- **Intentional difference in `search_or_create`**: Odoo creates only when
  `len(unique_keys) != len(found_trackers)`. The port creates the first
  occurrence of every key the search did not return. The two are equivalent
  while the six-field combination is unique in the database; with duplicate
  rows Odoo can miss a key and raise a KeyError, while the port creates it.

## Verified versus unknown

**Verified** by the 78 tests in `packages/addon-link-tracker/tests/`
(`url.test.ts`, `redirect.test.ts`, `link-tracker.test.ts`,
`search-or-create.test.ts`, `codes.test.ts`, `click.test.ts`, `html.test.ts`,
`text-links.test.ts`): the Odoo test scenarios named in the table above, plus
the query encode/decode helpers and `urljoin` cases. Expected values are
transcribed from the Odoo source or asserted by the cited Odoo tests; no
differential run against a live Odoo is included.

**Unknown**: the ORM compute/store/depends wiring and recompute triggers;
database collation and multi-record batching; translations (messages are
English here); the exact lxml tree shapes produced from malformed HTML; the
full HTML5 entity table; the werkzeug version's encoding corner cases beyond
the pinned monkeypatched helpers; HTTP preview behavior; and every DML effect
(click counters, campaign aggregates, code generation against a real unique
index).