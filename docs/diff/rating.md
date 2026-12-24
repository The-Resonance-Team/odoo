# Rating

## Scope

Odoo 20 `rating` adds customer ratings on top of `mail`: the `rating.rating`
model, the `rating.mixin` and `rating.parent.mixin` abstract mixins, extensions
of `mail.message` and `mail.thread`, public `/rate/` controllers and a small
frontend patch. This slice ports the pure behavior into
`packages/addon-rating`: one root entry point,
`packages/addon-rating/index.ts`, with `lib/` private. Tests import only that
root file. `addon-rating` sits in tier 1 of `.dependency-cruiser.cjs`: the pure
port imports no other addon, so the manifest's `mail` dependency does not
require `addon-mail` (the mail HTML/plaintext conversions stay with the caller).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/rating/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-rating` and unit-tested; it does
not mean the ORM wiring, SQL, indexes, access rules, views, assets, controllers
or DML around it are ported.

## Method mapping

### `rating.rating` (`models/rating.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_default_access_token` | `17-19` | `defaultAccessToken` | **Ported**, verified: a fresh 32-char lowercase hex token per call (`uuid.uuid4().hex` shape). |
| `_selection_target_model` | `21-23` | none | **Gap**: the `ir.model` search and its selection list stay with the ORM. |
| fields, `_order`, `_rec_name` | `26-54` | none | **Gap**: schema and stored columns. The `rating` selection text is `RATING_TEXT` in `rating-data.ts`. |
| `_rating_range` | `56-59` | `checkRatingRange`, `RATING_RANGE_ERROR` | **Ported**, verified for 0/2.5/5 accepted and -1/6 rejected with the Odoo message. The PostgreSQL `check` constraint is a Gap. |
| `_consumed_idx`, `_parent_consumed_idx` | `61-62` | none | **Gap**: partial indexes. |
| `_compute_res_name` | `64-71` | `computeResName` | **Ported**, verified: display name, `model/id` fallback on an empty name, and the Odoo f-string rendering of missing values (`False/False`, `res.partner/0`). |
| `_compute_resource_ref` | `73-79` | `computeResourceRef` | **Ported**, verified: `model,id` (id or 0) only when the model is in the environment, else `null`. |
| `_compute_parent_ref` | `81-87` | `computeParentRef` | **Ported**, verified: same decision on the parent fields. |
| `_compute_parent_res_name` | `89-96` | `computeParentResName` | **Ported**, verified: parent display name with the `model/id` fallback, `null` when the parent is not set. |
| `_get_rating_image_filename` | `98-100` | `getRatingImageFilename` | **Ported**, verified for the 0-1-3-5 thresholds. |
| `_compute_rating_image` | `102-113` | `computeRatingImageUrl` | **Ported**, verified for the URL half (`/rating/static/src/img/rating_{threshold}.png`). Reading the image bytes with `file_open`/`BinaryBytes` is a Gap. |
| `_compute_rating_text` | `115-118` | `computeRatingText` | **Ported**, verified. |
| `create` | `124-131` | `findParentData`, `planRatedOn` | **Partially ported**: the parent-data decision and the `rated_on` stamp are verified; the `ir.model` browse, `sudo` and the create DML are Gaps. |
| `write` | `133-138` | `findParentData`, `planRatedOn` | **Partially ported**: same decisions verified; the write DML is a Gap. |
| `unlink` | `140-143` | none | **Gap**: deleting the linked chatter message and the unlink itself. |
| `_find_parent_data` | `145-159` | `findParentData` | **Ported**, verified: copies the parent model id and id only when the record exposes the hook and the parent field is set; both empty otherwise. |
| `reset` | `165-172` | `resetRatingValues` | **Ported**, verified for the values (rating 0, fresh token, empty feedback, not consumed). The write is a Gap. |
| `action_open_rated_object` | `174-181` | `openRatedObjectAction` | **Ported**, verified: the form action of the rated record. |
| `_classify_by_model` | `187-208` | `classifyByModel` | **Ported**, verified: ratings without a model or id are skipped, insertion order is kept, `ratings` and `recordIds` stay aligned. |
| `_store_rating_fields` | `210-211` | `RATING_STORE_FIELDS` | **Ported**, verified field list. The `Store.FieldList` consumer is a Gap. |

### `rating_data` (`models/rating_data.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| constants and `RATING_TEXT` | `9-26` | `RATING_*` constants, `RATING_TEXT` | **Ported**, verified for the selection (values and untranslated labels); the thresholds are verified through the mappings below. |
| `OPERATOR_MAPPING` | `28-34` | `OPERATOR_MAPPING` | **Ported**, verified for membership, exclusion and the four comparisons; membership of a number throws the Python `TypeError`. |
| `OPMAP` | `36-42` | none | **Out of scope**: `SQL` objects stay with the ORM. |
| `_rating_avg_to_text` | `45-52` | `ratingAvgToText` | **Ported**, verified at 3.66/3.655/3.65, 2.33/2.32, 1/0.99 and 0. |
| `_rating_assert_value` | `54-55` | `ratingAssertValue` | **Ported**, verified for 0, 2.5 and 5 accepted and -0.01/5.01 rejected. A Python assert becomes a `RangeError` (see differences). |
| `_rating_to_grade` | `57-64` | `ratingToGrade` | **Ported**, verified around 4 and 3. |
| `_rating_to_text` | `66-75` | `ratingToText` | **Ported**, verified around 4, 3 and 1. |
| `_rating_to_threshold` | `77-86` | `ratingToThreshold` | **Ported**, verified around 4, 3 and 1. |

### `rating.mixin` (`models/rating_mixin.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fields and related computes | `17-26` | none | **Gap**: schema. The selection text is `RATING_TEXT`. |
| `_compute_rating_last_value` | `29-49` | `computeRatingLastValue` | **Ported**, verified: consumed ratings only, latest by write_date then id, 0 without one. The `array_agg` SQL query is the caller's. |
| `_compute_rating_stats` | `52-59` | `computeRatingStats` | **Ported**, verified: consumed ratings of at least 1, count and average per record, 0 defaults. |
| `_search_rating_avg` | `61-73` | `searchRatingAvg` | **Ported**, verified for `>`, `>=`, `<`, `<=` and the two-decimal equality; unknown operators return `null` (Odoo `NotImplemented`). The `_read_group` is the caller's. |
| `_compute_rating_avg_text` | `76-78` | `computeRatingAvgText` | **Ported**, verified. |
| `_compute_rating_satisfaction` | `81-97` | `computeRatingSatisfaction` | **Ported**, verified: happy percentage per record, 0 for none happy, -1 without ratings. |
| `write` | `99-110` | `planRatingMixinWrite` | **Partially ported**: the two side-effect decisions (res_name recompute on the record name, parent_res_id update on the parent field) are verified; `add_to_compute`, the ratings write and the DML are Gaps. |
| `_rating_get_parent_field_name` | `112-114` | `defaultRatingParentFieldName` | **Ported**, verified: no parent by default. |
| `_rating_domain` | `116-120` | `ratingDomain` | **Ported**, verified as a domain leaf list; the ORM domain translation is a Gap. |
| `_rating_get_repartition` | `122-151` | `getRatingRepartition` | **Ported**, verified: 1-5 initialized, values rounded to one decimal, average and total with `addStats`. The domain filtering and `_read_group` are the caller's. |
| `rating_get_grades` | `153-173` | `getRatingGrades` | **Ported**, verified. |
| `rating_get_stats` | `175-193` | `getRatingStats` | **Ported**, verified: average, total and per-value percentages. |
| `_rating_get_stats_per_record` | `195-235` | `getRatingStatsPerRecord` | **Ported**, verified: total, average and percentages per record, zero defaults, the `int(rating)` bucket. The batch flush is a Gap. |
| `_allow_publish_rating_stats` | `238-240` | `allowPublishRatingStats` | **Ported**, verified: false by default. |

### `rating.parent.mixin` (`models/rating_parent_mixin.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_rating_satisfaction_days` | `15` | `DEFAULT_RATING_SATISFACTION_DAYS` | **Ported**, verified: no day limit. |
| fields | `17-29` | none | **Gap**: schema. |
| `_compute_rating_percentage_satisfaction` | `31-55` | `computeRatingPercentageSatisfaction` | **Ported**, verified: count, happy percentage (-1 without ratings), average and average over 5 per parent. The optional write_date day filter is expressed by `ratingSatisfactionMinDate`. |
| `_search_rating_avg` | `57-73` | `searchParentRatingAvg`, `ratingSatisfactionMinDate` | **Ported**, verified: the shared operator decision and the UTC `now - days` datetime bound (null without days). The `_read_group` and domain are the caller's. |

### `mail.message` (`models/mail_message.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| fields | `11-15` | none | **Gap**: schema. The computes are ported below. |
| `_compute_rating_id` | `17-22` | `computeRatingId` | **Ported**, verified: the latest consumed rating by create_date, stable order on ties, `null` without one. |
| `_compute_rating_value` | `24-27` | `computeRatingValue` | **Ported**, verified: the rating value or 0. |
| `_search_rating_value` | `29-39` | `searchRatingValue`, `NEGATIVE_OPERATORS` | **Ported**, verified as a structured domain: `rating_ids any!` over consumed ratings, ORed with "no rating" for `in` a list with 0, `null` (Odoo `NotImplemented`) for negative operators. The SQL translation is a Gap. |
| `_store_message_fields` | `41-68` | none | **Gap**: `Store` field lists, access checks and the bus payload. |
| `_get_empty_domain` | `70-71` | `getEmptyDomain` | **Ported**, verified: the parent leaves plus `rating_value = 0`. The parent domain itself is the caller's. |

### `mail.thread` (`models/mail_thread.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `rating_ids` field | `12-15` | none | **Gap**: schema, domain and bypass-search access. |
| `unlink` | `18-23` | none | **Gap**: deleting the record's ratings after the unlink. |
| `_get_message_create_ignore_field_names` | `25-27` | `getMessageCreateIgnoreFieldNames` | **Ported**, verified: adds `rating_id` to the base set. |
| `_rating_apply_get_default_subtype_id` | `31-32` | `RATING_APPLY_DEFAULT_SUBTYPE_XMLID` | **Partially ported**: the xmlid constant is verified; resolving it to an id is a Gap. |
| `_rating_get_operator` | `34-41` | `getRatingOperator` | **Ported**, verified: the user partner when `user_id` exists and is set, else none. |
| `_rating_get_partner` | `43-51` | `getRatingPartner` | **Ported**, verified: the customer when `partner_id` exists and is set, else none. |
| `_rating_get_access_token` | `55-79` | `planRatingAccessToken` | **Ported**, verified for the decision: first unconsumed rating of the partner reused, else create values (partner, rated partner, model, id, not internal). `check_access`, `sudo`, the `ir.model` id and the create are Gaps. |
| `rating_send_request` | `81-97` | none | **Gap**: mail template rendering and sending. |
| `rating_apply` | `99-163` | `checkRatingApplyRate`, `checkRatingApplyTarget`, `ratingApplyValues`, `buildRatingBody`, `computeScheduledDate`, `planRatingApplyMessage` | **Ported**, verified for the decisions: 0-5 range, rating required, consumed write values, exact HTML body, two-hour delayed schedule, and update-the-message versus post (author, rating id, default or given subtype). The token search, `plaintext2html`, chatter post/message update and `sudo` are Gaps. |
| `_message_create` | `168-206` | `splitMessageCreateValues`, `planRatedMessageValues` | **Ported**, verified for the decisions: rating keys stripped from message values; a rating value creates a consumed rating (linked to the message when the author is the current partner); a rating id is linked back only on a partner/model/res_id match. The ORM create and `html2plaintext` are Gaps. |
| `_get_allowed_message_params` | `208-209` | `getAllowedMessageParams` | **Ported**, verified: adds `rating_value`. |
| `_message_update_content` | `211-219` | `planMessageUpdateContent` | **Ported**, verified: a truthy value updates the rating and feedback, exactly `False` detaches and unlinks, 0 and `None` do nothing. The write/unlink are Gaps. |

### `/rate` controllers (`controllers/main.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `MAPPED_RATES` | `19-23` | `MAPPED_RATES` | **Ported**, verified: 1/5/10 to 1/3/5. |
| `rate_names` template values | `55-59` | `RATING_RATE_NAMES` | **Ported**, verified: the untranslated labels. Translations are Gaps. |
| `action_open_rating` | `27-61` | `checkRatingRate`, `canPartnerRate`, `ratingRequestLang` | **Partially ported**: the rate check, the commercial-partner decision and the language fallback are verified. The route, token search, `ir.model` display name, template rendering and translations are Gaps. |
| `action_submit_rating` | `63-88` | `checkRatingRate` | **Partially ported**: the POST rate check is verified. `int(rate)`, the `rating_apply` call, the GET/POST branch and rendering are Gaps. |
| `_get_rating_and_record` | `90-98` | none | **Gap**: token search, record browse, existence check and 404. |

### Frontend (`static/src`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `Rating.markupFeedback` | `rating_model.js 18-21` | `markupFeedback`, `convertLineBreakToBr` | **Ported**, verified: owl `htmlEscape` order then every \\r/\\n to `<br/>`. Odoo returns markup; the port returns a string. |
| `Rating` model fields and registration | `rating_model.js 4-23` | none | **Gap**: model registration and fields. |
| `Message.computeIsEmpty` patch | `message_model_patch.js 12-14` | `computeMessageIsEmpty` | **Ported**, verified. |
| `Message.removeParams` patch | `message_model_patch.js 16-18` | `messageRemoveParams` | **Ported**, verified: `rating_value: false` overrides the base params. |
| `Thread.setup` patch | `thread_model_patch.js 7-15` | `THREAD_RATING_DEFAULTS` | **Ported**, verified keys and undefined values. The patch itself is a Gap. |
| `messaging_menu_item_patch.js`, `notification_item_patch.js` and its xml | `static/src/core/web/` | none | **Gap**: UI patching. |
| mock server models, `rating_test_helpers.js` | `static/tests/` | `RATING_STORE_FIELDS` | **Gap** for the test infrastructure; the stored field list is shared with the Python `_store_rating_fields`. |
| SCSS, QWeb templates, assets, icons, i18n | `static/src/scss`, `views`, `i18n` | none | **Gap**: presentation, styling and translations. |

### Supporting `odoo/tools/float_utils.py`

| Odoo 20 function | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `float_round` (HALF-UP) | `100-161` | `floatRound` | **Ported**, verified against the pinned source under Python for 2.675, 1.005, -1.005, 2.5, -2.5, 1.234, 3.666666, 3.655, 3.665 and 0.005 at 0/1/2 decimals. |
| `float_is_zero` | `174-196` | `floatIsZero` | **Ported**, verified at the 2-decimal epsilon. |
| `float_compare` | `217-249` | `floatCompare` | **Ported**, verified for the Odoo docstring cases (1.432/1.431 equal, 0.006/0.002 greater) and the rounding ties. |
| `UP`, `DOWN`, `HALF-DOWN`, `HALF-EVEN` methods | `100-161` | none | **Out of scope**: rating only uses the default HALF-UP method. |

## Odoo tests

`addons/rating/tests/test_controller.py` (`test_controller_rating`) asserts
route behavior (GET renders without consuming the rating, response contents)
and the commercial-partner access case. Only the partner decision is a pure
expectation and it is ported (demo user with another commercial partner cannot
rate; the rating customer, an anonymous public user and a portal child contact
of the same commercial partner can). The GET-no-consume and rendering
assertions are route Gaps.

`addons/rating/tests/test_security.py` (`test_rating_access`) asserts that
portal and public users get an `AccessError` creating or writing ratings while
employees do not. That is access-rights behavior and is a Gap: the pure port
carries no ACLs.

## Gaps

Storage-backed behavior that stays with the ORM and the apps:

- `rating.rating` schema: every field, the `ir.model` many2ones and reference
  fields, `_order`/`_rec_name`, the `check(rating between 0 and 5)`
  constraint, the two partial indexes, `message_id` cascade and the chatter
  message unlink.
- `rating.mixin` and `rating.parent.mixin` schemas, stored computes,
  `compute_sudo`, group restrictions and related fields.
- `mail.message` and `mail.thread` field extensions (`rating_ids`,
  `rating_id`, `rating_value`), the `bypass_search_access` domains and the
  record-unlink cleanup.
- SQL: `_read_group` aggregations (`__count`, `rating:avg`), the
  `array_agg ... ORDER BY write_date DESC, id DESC` query, the batch flush,
  the `rating_value` search translation and `OPMAP`.
- ORM services and DML: `create`, `write`, `unlink`, `sudo`, `check_access`,
  `add_to_compute`, `_xmlid_to_res_id`, `ir.model._get`, browse/exists.
- Mail: template rendering and sending (`rating_send_request`), chatter
  posting and message content updates, `plaintext2html`/`html2plaintext`,
  scheduled sending, and the `Store` field lists and bus payloads
  (`_store_message_fields`).
- Controllers: the two `/rate/` routes, token search, record existence and
  404, `int(rate)`, template rendering and translation.
- Frontend: model registration and fields, patch application, the messaging
  menu and notification patches, SCSS, QWeb views, assets and icons.
- Access rights (`security/ir.access.csv`), record rules, translations
  (`i18n`), views and the manifest.
- Binary image loading from `static/src/img` (`file_open`).

## Verified versus unknown

**Verified** by `packages/addon-rating/tests/` (116 tests across ten files):
the float helpers, the rating value mappings, the res_name/ref/parent
decisions, the image filename and URL, the constraint check, the parent-data
and rated_on plans, reset and action values, the classification, the mixin and
parent computes over grouped rows, the average searches, the write plans, the
domain and repartition/grade/stats helpers, the message rating computes and
search domain, the `rating_apply` and message create/update decisions, the
controller rate/label/partner/language decisions and the frontend string
helpers. Expected values are transcribed from the Odoo source, the named Odoo
tests, and for the float helpers generated with the pinned source under
Python. No differential run against a live Odoo is included.

**Unknown**: ORM compute/store/depends wiring and cache invalidation; whether
the JavaScript float arithmetic of the SQL averages matches PostgreSQL's
`AVG` bit for bit (the port divides the provided sum by the provided count);
the `Store` payload shape consumed by the web client; translation output;
access-right behavior; XML view rendering; and the frontend runtime behavior of
the patches. The controller partner check is ported as a boolean decision, not
as a route response.

## Intentional differences

- Odoo `False`/empty recordset values are `null` in TypeScript; field-name
  lists (`RATING_STORE_FIELDS` and the `rating_value` message params) keep the
  Odoo names because the ORM consumes them.
- Odoo dictionary keys are camelCase in the port (`rated_on` → `ratedOn`,
  `parent_res_model_id` → `parentResModelId`, `rating_value` → `ratingValue`,
  ...). `computeResName` still renders the Odoo f-string, including `False`
  for missing values.
- `_rating_assert_value`'s Python assert becomes a `RangeError`; the
  `ValueError`/`UserError` checks become `RatingError` with a stable code and
  the English source message (callers translate).
- The `%d` of the error messages truncates with `Math.trunc`, like Python.
- `getRatingRepartition` returns a numeric-keyed `Map`: a JavaScript object
  would stringify the rounded keys (2.5).
- `markupFeedback` returns a plain string; HTML safety is the caller's.
- The search helpers return domain descriptors (leaf tuples or a structured
  `any!`/`or` object), not `Domain` objects; `null` means Odoo's
  `NotImplemented`.
- The message-create/update plans return the values and ids to write instead of
  performing the ORM calls.

## Evidence

`odoo-old/addons/rating/models/rating.py`, `rating_data.py`,
`rating_mixin.py`, `rating_parent_mixin.py`, `mail_message.py`,
`mail_thread.py`, `odoo-old/addons/rating/controllers/main.py`,
`odoo-old/addons/rating/static/src/`, `odoo-old/addons/rating/tests/`,
`odoo-old/odoo/tools/float_utils.py`, `odoo-old/odoo/orm/domains.py`, and
the tests under `packages/addon-rating/tests/`.
