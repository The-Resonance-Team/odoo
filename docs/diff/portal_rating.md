# Portal rating

## Scope

Odoo 20 `portal_rating` is an auto-installed bridge between `portal` and
`rating`: it adds publisher-comment fields to `rating.rating`, exposes
rating data through the portal chatter message formatting, extends the portal
message fetch domain with a rating filter, and adds the frontend rating
composer/chatter assets. The Python side is small (`models/ir_http.py`,
`models/mail_message.py`, `models/rating_rating.py`,
`controllers/thread.py`, `controllers/portal_rating.py`); the rest is
views, QWeb templates and JS/SCSS assets. The addon ships no Python tests at
the pin.

This slice adds `packages/addon-portal-rating`: one root entry point,
`packages/addon-portal-rating/index.ts`, with `lib/` private and tests that
import only the root. The functions take plain values, so the package declares
no workspace dependency. The Odoo addon depends on `portal` and `rating`;
`addon-portal` exists in this repo, but there is no `addon-rating` package
here, so no runtime import to `addon-rating` is possible.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-portal-rating` sits in tier 4, above `addon-portal` and
`addon-rating` (both tier 3, declared to respect the stated Odoo deps).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/portal_rating/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-portal-rating` and unit-tested; it
does not mean the HTTP route, ORM reads/writes, access enforcement, views or
frontend assets are ported.

## Method mapping

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_translation_frontend_modules_name` | `9-15` | `computeFrontendTranslationModules` | **Ported**: `mods + ['portal_rating']`, appended without deduplication. The translation cache and super chain are the caller's. |

### `mail.message` (`models/mail_message.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_portal_get_default_format_properties_names` | `12-24` | `computePortalRatingFormatPropertiesNames` | **Ported**: when `ratingInclude` is true, adds `rating` and `rating_value` to the base property set; otherwise returns a copy of the base. The base set is the caller's (e.g. `addon-portal`'s `getDefaultFormatPropertiesNames`). |
| `_portal_message_format` | `26-60` | `applyPortalRatingToMessageValues` | **Ported** for the merge decision: when `rating` is not requested returns the values unchanged; when requested sets `rating_id` to the formatted publisher rating or `{}`, and sets `rating_stats` only for records whose stats are supplied (Odoo's `hasattr(record, 'rating_get_stats')` gate). The `search_read`, `sudo()`, record browse, `rating_get_stats()` call and the message/record iteration are the caller's. |
| `_portal_message_format_rating` | `62-79` | `formatPublisherRating` | **Ported**: derives `publisher_avatar` from the publisher partner id, defaults `publisher_comment`/`publisher_name` to `''`, preserves `id`, and normalizes `publisher_id` to the id or `false`. The `format_datetime(env, ...)` call is the caller's; the formatted datetime is passed in. |

### `rating.rating` (`models/rating_rating.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `publisher_comment` / `publisher_id` / `publisher_datetime` fields | `10-16` | none | **Out of scope**: field/storage definition belongs to the ORM/schema layer. |
| `_synchronize_publisher_values` | `48-58` | `hasPublisherComment`, `synchronizePublisherValues` | **Ported** for the value-defaulting decision: when a publisher comment is set, fill missing `publisher_datetime` (now) and missing `publisher_id` (current partner). The in-method access check, mutation, and `fields.Datetime.now()` / current-user lookup are the caller's. |
| `_check_synchronize_publisher_values` | `29-46` | `publisherAccessAllowedByEditorGroup`, `decidePublisherAccess`, `PUBLISHER_COMMENT_ACCESS_ERROR` | **Ported** for the access decision: a resolved `website.group_website_restricted_editor` membership bypasses the check; otherwise any unwritable related model denies with the fixed message `"Updating rating comment require write access on related record"`. The xmlid lookup, `has_group`, `_classify_by_model`, `check_access('write')` and `AccessError` raise are the caller's. |
| `create` | `18-24` | `hasPublisherComment`, `synchronizePublisherValues`, `decidePublisherAccess` | **Partial / gap**: the per-value synchronization and access decisions are ported as primitives, but the ORM create flow (synchronize-then-create, then post-create access check when any created rating has a publisher comment) is not ported. |
| `write` | `26-28` | `hasPublisherComment`, `synchronizePublisherValues`, `decidePublisherAccess` | **Partial / gap**: same as create; the ORM write orchestration is not ported. |

### Portal thread controller (`controllers/thread.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PortalRatingThreadController._setup_portal_message_fetch_extra_domain` | `9-16` | `extendPortalMessageFetchDomain` | **Ported**: when `rating_value` is not the missing sentinel (Odoo's `is not False`, so `0` is kept), appends a `('rating_value', '=', float(value))` constraint AND-composed with the base domain. Represented as a prefix-notation domain array (repo convention) rather than Odoo's `Domain` object normalization. |

### Portal rating controller (`controllers/portal_rating.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PortalRating.publish_rating_comment` (`/website/rating/comment`, jsonrpc, user, POST) | `8-22` | none | **Out of scope**: HTTP/jsonrpc route, request/env/ORM access, record write and the `_portal_message_format_rating` call on the read result. The formatting decision it returns is ported as `formatPublisherRating`. |

### Views and frontend assets

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `views/rating_rating_views.xml`, `views/portal_templates.xml`, `views/rating_templates.xml` | manifest `data` | none | **Out of scope**: QWeb/XML view/template layer. |
| `static/src/**` (portal chatter patches, rating composer, SCSS, XML templates) | manifest `assets` | none | **Out of scope**: frontend/UI assets. |
| `__manifest__.py` (`auto_install: True`, deps `portal`, `rating`) | manifest | none | **Out of scope**: module packaging/install metadata. The `portal` dep is represented by tier placement; the `rating` dep has no corresponding `addon-rating` package in this repo (see unknowns). |

## Intentional differences

- `formatPublisherRating` takes a plain input with the caller-formatted
  `publisherDatetimeFormatted` string instead of calling Odoo's
  `format_datetime(env, ...)`. This matches the repo's pure-port pattern (the
  locale/timezone formatting is an environment concern).
- Domain composition is represented as prefix-notation arrays
  (`['&', ...domain, leaf]`) rather than Odoo's `Domain` object; this follows
  the existing addon domain convention and preserves the AND semantics.
- `synchronizePublisherValues` returns a new object and does not perform the
  access check; the access decision is exposed separately as
  `publisherAccessAllowedByEditorGroup` / `decidePublisherAccess` so the ORM
  layer can wire checks and errors.

## Unknowns / gaps

- No `addon-rating` package exists in this workspace, so the Odoo `rating`
  dependency is only reflected by tier placement in
  `.dependency-cruiser.cjs`, not by an importable package. Rating stats payload
  shape (`rating_get_stats`) is owned by the `rating` mixin and is treated as
  opaque pass-through data here.
- ORM create/write orchestration for `rating.rating` (including the post-create
  access re-check) is not ported; only the pure decisions are.
- The HTTP controller `publish_rating_comment` and all frontend assets/views are
  runtime/UI concerns and are not ported.
- `format_datetime` output for publisher comment timestamps depends on locale/
  timezone and is delegated to the caller.
