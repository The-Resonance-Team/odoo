# UTM

## Scope

Odoo 20 `utm` (UTM Trackers) provides the marketing mixin and the campaign,
medium, source, stage and tag models, plus the cookie dispatch hook in
`ir.http`. The Python side is eight files under
`addons/utm/models/` (490 lines including the two model-less files). The
rewrite's storage already exists in
`packages/pkg-db/prisma/models/utm.prisma` (`UtmCampaign`, `UtmStage`,
`UtmMedium`, `UtmSource`, `UtmTag`, `UtmTagRel`) and the CRM lead columns in
`packages/pkg-db/prisma/models/crm/crm.prisma`; storage is not behavior. This
slice adds the pure behavior in `packages/addon-utm`: one root entry point,
`packages/addon-utm/index.ts`, with `lib/` private. Tests import only that
root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-utm` sits in tier 2, above `addon-base` (tier 1), matching the
`utm` manifest dependency `base` (`web` is the frontend and out of scope).
The package declares no workspace dependency because every port takes plain
values.

Out of scope: views, data files, security, static assets, i18n, the
frontend, controllers and routes, and ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/utm/` unless stated otherwise). Line numbers are
that checkout's.

"Ported" means the pure body is in `addon-utm` and unit-tested; it does not
mean the ORM wiring, searches, writes or translations around it are ported.

## Method mapping

### `utm.mixin` (`models/utm_mixin.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_selection_target_model` | `18-27` | none | **Out of scope**: an `ir.model` search feeding a reference selection (ORM). |
| `campaign_id`, `source_id`, `medium_id`, `utm_reference` fields | `29-38` | none | **Storage only**: the relations and `utmReference` column exist in `pkg-db`; no ORM fields are ported. |
| `default_get` | `40-72` | `planUtmDefaults` | **Ported** for the pure decision: the salesman bypass, the cookie lookup per requested tracking field, many2one resolution and reference validation. Cookies, `_find_or_create_record`, registry existence and the `super()` values are inputs; the write is the caller. No Odoo test covers it. |
| `tracking_fields` | `74-87` | `TRACKING_FIELDS`, `trackingFields` | **Ported**: the four (URL parameter, field, cookie) triples in source order. |
| `_tracking_models` | `89-95` | `trackingModels` | **Ported** given field metadata: the many2one comodels of the tracking fields. |
| `find_or_create_record` | `97-113` | `planFindOrCreate` | **Ported** as a plan: tracked models go through find-or-create, others are created with their `_rec_name`. The id and `display_name` result are the caller's. |
| `_find_or_create_record` | `115-130` | `planFindOrCreateRecord` | **Ported** as the stripped search term and create values (`is_auto_campaign` only when the field exists). The `=ilike` search with `active_test=False` and the create are the caller. Odoo leaves `record` unbound for an empty cleaned name; the port plans the create instead. |
| `_get_unique_names` | `132-191` | `uniqueNameSearchTerms`, `getUniqueNames` | **Ported** after the search: the caller runs the `name ilike` domain with `utm_check_skip_record_ids` and passes the returned names. Counters are shared per base name, so holes fill in order. Odoo cases: `test_utm.py:85-184`; docstring example `utm_mixin.py:139-142`. |
| `_split_name_and_count` | `193-207` | `splitNameAndCount` | **Ported**: `(.*)\s+\[([0-9]+)\]` anchored at the start, default counter 1. Odoo cases: `test_utm.py:186-196`. |
| `_utm_ref` | `209-236` | `planUtmRef` | **Ported** as a plan: existing record, missing unprotected id, malformed id or create (record values plus the `ir.model.data` values). `env.ref`, `sudo`, create and the `ir.model.data` write are the caller. Odoo cases: `test_utm_consistency.py:16-40`. |
| `SELF_REQUIRED_UTM_REF` | `238-255` | `SELF_REQUIRED_UTM_REF`, `protectedUtmRefs` | **Ported** as the 5 media + 9 source map and its per-model xml id filter. |

### `utm.campaign` (`models/utm_campaign.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields, `_rec_name`, defaults | `8-29` | `campaignDefaults` | **Storage only** plus the pure defaults: active and is_auto_campaign are literals, `user_id` is the current user and `stage_id` is the first stage (the caller resolves the search and passes it, `false` when none). |
| `_unique_name` constraint | `31-34` | none | **Storage only**: the unique index exists in `pkg-db`. |
| `_compute_name` | `36-42` | `computeCampaignNames` | **Ported**: unique names from titles; the caller excludes the record itself through `utm_check_skip_record_ids` before passing existing names. Odoo case: `test_utm.py:12-23`. |
| `create` | `44-53` | `planCampaignCreate` | **Ported**: title falls back to the name, then the name is replaced only when the unique form is truthy. The write is the caller. |
| `_group_expand_stage_ids` | `55-61` | none | **Out of scope**: an ORM search ordered by `_order` for kanban grouping. |

### `utm.medium` (`models/utm_medium.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `name`, `active`, `_order` | `9-20` | `UTM_MEDIUM_DEFAULTS` | **Storage only** plus the `active` default. |
| `_unique_name` constraint | `17-20` | none | **Storage only**: the unique index exists in `pkg-db`. |
| `create` | `22-27` | `planNamedCreate` | **Ported**: the unique name is assigned unconditionally, so a falsy result stays falsy. The write is the caller. |
| `_unlink_except_utm_medium_record` | `29-45` | `checkProtectedUtmUnlink` | **Ported**: returns the first protected reference with Odoo's English message. `env.ref` is an input; the `UserError` raise is the caller. Odoo case: `test_utm_consistency.py:42-51`. |

### `utm.source` (`models/utm_source.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `name` field | `7-16` | none | **Storage only**. |
| `_unique_name` constraint | `13-16` | none | **Storage only**: the unique index exists in `pkg-db`. |
| `create` | `18-23` | `planNamedCreate` | **Ported**: same unique-name body as the medium create. The write is the caller. |
| `_generate_name` | `25-41` | `generateSourceName` | **Ported**: false without content, newlines to spaces, 24+ code points cut to 20 plus "...", and the creation date rendered as a date (`fields.Date.to_string`). `create_date` and the model description are inputs; the translation wrapper is English here. No Odoo test. |
| `_unlink_except_utm_source_record` | `43-59` | `checkProtectedUtmUnlink` | **Ported**: the source variant of the protected unlink check. Odoo case: `test_utm_consistency.py:42-51`. |

### `utm.stage` and `utm.tag` (`models/utm_stage.py`, `models/utm_tag.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `utm.stage` `name`, `sequence`, `_order` | `utm_stage.py:8-16` | `UTM_STAGE_DEFAULTS` | **Storage only** plus the `sequence` default. |
| `utm.tag._default_color` | `utm_tag.py:16-17` | `tagColorFromDraw`, `TAG_COLOR_MIN`, `TAG_COLOR_MAX` | **Ported**: `randint(1, 11)` becomes a mapping from a uniform draw in [0, 1) onto the inclusive range; the caller supplies randomness. No Odoo test. |
| `utm.tag` `name`, `color`, `_name_uniq` | `utm_tag.py:19-27` | none | **Storage only**: the translated name and unique index exist in `pkg-db`. |

### `ir.http` (`models/ir_http.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_utm_domain_cookies` | `10-12` | `planUtmCookies` `domain` argument | **Ported** as an input: the caller passes `request.httprequest.host`. |
| `_set_utm` | `14-21` | `planUtmCookies` | **Ported** for the decision: for each present URL parameter whose cookie differs, plan a cookie with `max_age = 31 * 24 * 3600` and the host domain. `Response.load`, `set_cookie` and the request object are the caller. `test_routes.py` only covers web session destroy, not UTM cookies. |
| `_post_dispatch` | `23-26` | none | **Out of scope**: the dispatch hook. |

## Verified versus unknown

**Verified** by `packages/addon-utm/tests/` (50 tests across four files):
the `_split_name_and_count` cases, the `_get_unique_names` docstring
example, the full `test_name_generation` scenario for all three models
(including hole filling after unlink, prefix-only names, copy and campaign
quick creation), the duplicate-mark batch, campaign title fallback and
compute, and medium/source falsy assignment (`names.test.ts`); the tracking
triples and models, find-or-create plans, `_utm_ref` existing/missing/create/
malformed, the protected reference counts and every `default_get` branch
(`mixin.test.ts`); source name generation (newlines, both length boundaries,
code-point counting, date truncation), the medium/source unlink messages and
allowed cases, tag color boundaries and campaign/medium/stage defaults
(`models.test.ts`); the cookie diff, all four tracking parameters, the max
age and the domain (`http.test.ts`). Expected values are transcribed from
the Odoo source or asserted by the cited Odoo tests; no differential run
against a live Odoo is included.

**Unknown**: the ORM compute/store/`depends`/`precompute` wiring and
recompute triggers; the case-insensitive `ilike` search (database collation,
wildcards) and the `utm_check_skip_record_ids` exclusion, which the caller
performs; multi-record recordsets and batching; translations (messages and
names are English in the port); `env.ref` resolution, `sudo` and the
`ir.model.data` uniqueness; cookie attributes beyond `max_age` and `domain`
(path, secure, httponly, the "optional" cookie type); the `has_group`
resolution behind the salesman bypass; the server timezone of
`fields.Datetime.today()` (the caller supplies the date); the actual
distribution of `randint` (the port maps a uniform draw); access rights; and
everything in the out-of-scope list.

## Intentional differences

- Odoo's `False` is `false` in the port; record ids are plain numbers and
  recordsets become plans or plain values.
- Errors are returned instead of raised: a malformed protected xml id is
  `{kind: 'malformed'}`, and the unlink check returns Odoo's message.
- A reference cookie with a non-numeric id is voided; Odoo's `int(res_id)`
  raises `ValueError`.
- An empty cleaned name plans a create; Odoo raises `UnboundLocalError`
  because `record` was never assigned.
- `utm.tag._default_color` takes a random draw instead of calling
  `randint`.

Evidence: `odoo-old/addons/utm/models/utm_mixin.py`,
`odoo-old/addons/utm/models/utm_campaign.py`,
`odoo-old/addons/utm/models/utm_medium.py`,
`odoo-old/addons/utm/models/utm_source.py`,
`odoo-old/addons/utm/models/utm_stage.py`,
`odoo-old/addons/utm/models/utm_tag.py`,
`odoo-old/addons/utm/models/ir_http.py`,
`odoo-old/addons/utm/tests/test_utm.py`,
`odoo-old/addons/utm/tests/test_utm_consistency.py`,
`packages/pkg-db/prisma/models/utm.prisma` and the tests under
`packages/addon-utm/tests/`.
