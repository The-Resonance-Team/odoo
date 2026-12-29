# Marketing Card

## Scope

Odoo 20 `marketing_card` (Marketing Card) generates personalised shareable
cards for campaign records, renders them as images and sends them through
mailings. This slice adds the pure behavior in
`packages/addon-marketing-card`: one root entry point,
`packages/addon-marketing-card/index.ts`, with `lib/` private. Tests import
only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-marketing-card` sits in tier 3, above `addon-mail` and `addon-utm`
(tier 2), matching the source addon's marketing/mailing lineage (`website`,
`mass_mailing`, `link_tracker` and `base_report_wkhtmltox` are not ported).
The package declares no workspace dependency: every port takes plain values,
so the tier order, not an import, represents the Odoo dependency.

Out of scope: views, data, demo data, security groups and access rules,
static assets and SCSS, i18n, the manifest itself, HTTP routes, QWeb
rendering, image rendering, mail sending, link tracking and the LinkedIn
network calls. Storage-backed models are listed under Gaps.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/marketing_card/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-marketing-card` and unit-tested; it
does not mean the ORM wiring, searches, writes, rendering or translations
around it are ported. **Ported, verified** is used only when a test in
`packages/addon-marketing-card/tests` asserts it.

## Method mapping

### `card.template` (`models/card_template.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `TEMPLATE_DIMENSIONS` | `7` | `TEMPLATE_DIMENSIONS` | **Ported, verified**: the (600, 315) render size. `tests/models.test.ts`. |
| `TEMPLATE_RATIO` | `8` | `TEMPLATE_RATIO` | **Ported, verified**: 40/21. `tests/models.test.ts`. |
| `name`, `default_background`, `body` fields | `15-17` | none | **Out of scope**: ORM fields, stored images and a rendered HTML body. The body's render pipeline is a Gap. |
| `primary_color`, `secondary_color`, `primary_text_color`, `secondary_text_color` | `19-22` | `CARD_TEMPLATE_COLOR_DEFAULTS` | **Ported, verified** as field defaults; the fields are ORM. `tests/models.test.ts`. |

### `card.card` (`models/card_card.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_lang_get` | `11-13` | none | **Out of scope**: the selection is the installed `res.lang` records from the database. |
| `active`, `lang`, `campaign_id`, `res_model`, `res_id`, `image`, `requires_sync`, `share_status` fields | `15-25` | `CARD_CARD_DEFAULTS`, `SHARE_STATUS_SELECTION` | **Ported, verified** for the pure defaults and the selection map; the ORM fields and relations are not ported (Gaps). `tests/card-card.test.ts`. |
| `_campaign_record_lang_unique` constraint | `27-30` | `CARD_UNIQUE_KEY_FIELDS`, `CARD_UNIQUE_KEY_MESSAGE`, `cardIdentity` | **Ported, verified**: the field triple, the English message and a stable identity key. The database unique index is storage (Gaps). `tests/card-card.test.ts`. |
| `_compute_display_name` | `32-40` | `planDisplayNameCompute` | **Ported, verified** for the grouping decision: cards without model or res_id get an empty name, others group by model. The `fetch`/`browse` reads are the caller's. `tests/card-card.test.ts`. |
| `_compute_res_model` | `42-46` | none | **Out of scope**: a plain ORM assignment from the campaign. |
| `_gc_card` | `48-54` | `cardGcCutoff`, `CARD_IMAGE_CLEANUP_INTERVAL_PARAM`, `CARD_IMAGE_CLEANUP_INTERVAL_DEFAULT_DAYS` | **Ported, verified**: the 60-day default, the named config parameter, the cutoff and the falsy-interval early return. Reading the parameter and unlinking are the caller's. `tests/card-card.test.ts`. |
| `_get_card_url` | `56-57` | `cardImagePath` | **Ported, verified**. `tests/card-card.test.ts`. |
| `_get_redirect_url` | `59-60` | `cardRedirectPath` | **Ported, verified**. `tests/card-card.test.ts`. |
| `_get_path` | `62-66` | `cardPath` | **Ported, verified**: `{base_url}/cards/{slug}/{suffix}`. Slug and base URL are inputs. `tests/card-card.test.ts`. |

### `card.campaign` (`models/card_campaign.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_unrestricted_rendering` | `15` | none | **Out of scope**: a security policy attribute. Access control is not ported. |
| `_default_card_template_id` | `17-18` | `cardCampaignDefaults` | **Ported, verified** as the first-template default: the caller passes the id found by the search. `tests/models.test.ts`. |
| `_get_model_selection` | `20-27` | `CARD_TARGET_MODELS`, `cardTargetModelSelection` | **Ported, verified**: the five hardcoded models and the filter against present ir.model entries. The search is the caller's. `tests/card-campaign.test.ts`. |
| fields and defaults | `29-94` | `CARD_CAMPAIGN_DEFAULTS`, `CARD_CAMPAIGN_DEFAULT_TEXTS` | **Ported, verified** for `active` and the English text defaults (`Card Title`, `Details`, `Help us share the news`); the user default is a caller input. Translations and the ORM fields are not ported. `tests/models.test.ts`. |
| `_check_access_right_dynamic_template` | `163-179` | none | **Out of scope**: deliberately a no-op that delegates write access to `card.template`; it is an access-control decision, not a pure compute. |
| `_compute_image_preview` | `181-188` | none | **Gap**: needs QWeb rendering of the template and the wkhtmltopdf image engine. |
| `_compute_mailing_count` | `190-197` | `countMailingsByCampaign` | **Ported, verified** after the read_group: zero for every campaign and one per matching mailing. `tests/card-campaign.test.ts`. |
| `_compute_res_model` | `199-203` | `campaignResModel` | **Ported, verified**: the preview model wins, otherwise the current value. `tests/card-campaign.test.ts`. |
| `_compute_target_url_placeholder` | `205-212` | `targetUrlPlaceholderKind` | **Ported, verified** as the placeholder kind (`target-record-or-home` for a `website.published.mixin` model, else `home`). The translated strings stay in the caller. `tests/card-campaign.test.ts`. |
| `_onchange_model` | `214-223` | `planModelOnchange` | **Ported, verified**: no reset without an origin model or on the same model; otherwise every model-dependent path resets and an image.mixin model without an image path gets `image_512`. `tests/card-campaign.test.ts`. |
| `create` | `225-240` | `planCampaignLinkTracker` | **Ported, verified** for the link tracker values: target or base URL, campaign name as title, optional UTM source and the name+datetime label. Creating the tracker is the caller's. `tests/card-campaign.test.ts`. |
| `write` | `242-267` | `checkModelChangeWithCards`, `cardCampaignTargetUrl` | **Ported, verified** for the model-change guard (only a changed model on a campaign with cards is refused) and the target URL fallback. Marking cards `requires_sync` is a search/write the caller performs. `tests/card-campaign.test.ts`. |
| `action_view_cards`, `action_view_cards_clicked`, `action_view_cards_shared` | `269-288` | none | **Out of scope**: window action dictionaries with xmlids, contexts and domains. |
| `action_view_mailings` | `290-299` | none | **Out of scope**: a window action. |
| `action_preview` | `301-304` | none | **Out of scope**: window action; the preview card path is `cardPath`. |
| `action_share` | `306-324` | none | **Out of scope**: window action with a mailing context and the default body. |
| `_fetch_or_create_preview_card` | `326-353` | `previewCardLang` | **Ported, verified** for the language fallback (`env.lang`, then user language, then `en_US`). Search, create and the image render are the caller's (image render is a Gap). `tests/card-card.test.ts`. |
| `_action_share_get_default_body` | `355-394` | none | **Gap**: a large HTML mail body with translated strings; it belongs to the mailing template layer. |
| `_get_record_url` | `396-403` | `cardRecordUrl` | **Ported, verified**: a published record's absolute URL, otherwise the empty string. The `is_published` read is the caller's. `tests/card-campaign.test.ts`. |
| `_get_image_bin` | `409-433` | `canRenderCardImage` | **Ported, verified** for the first guard (no template body, no image) and the None/empty distinction documented in the Gap. The render engine call is a Gap. `tests/card-campaign.test.ts`. |
| `_update_cards` | `435-474` | `missingCardResIds`, `CARD_RENDER_BATCH_SIZE` | **Ported, verified** for the creation set (`res_ids` minus existing, first-seen order) and the 100-card batch. Searches, rendering, `requires_sync` writes and commits are the caller's. `tests/card-campaign.test.ts`. |
| `_get_url_from_res_id` | `476-478` | `cardUrlFromResId` | **Ported, verified**: the card path when a card exists, else the target URL. `tests/card-campaign.test.ts`. |
| `_compute_render_model` | `484-488` | none | **Out of scope**: a plain ORM assignment. |
| `_get_card_element_values` | `490-527` | `CARD_TEXT_ELEMENT_FIELDS`, `resolveCardTextElement`, `resolveCardTextElements`, `resolveCardImageValue`, `naiveDateTimeInTimezone`, `convertValueTimezone` | **Ported, verified**: the five text elements, the static/dynamic/no-path branches, first mapped value, path on a failed lookup, image field membership, and the UTC-to-record-timezone shift. Odoo cases: `test_campaign.py:273-285` (empty path), `:287-320` (datetime), `:184-271` (rendered values). `tests/card-render.test.ts`. |

### `card.campaign.tag` (`models/card_campaign_tag.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_default_color` | `10-11` | `cardTagColorFromDraw`, `CARD_TAG_COLOR_MIN`, `CARD_TAG_COLOR_MAX` | **Ported, verified**: `randint(1, 11)` represented as a uniform draw mapped onto 1..11. `tests/models.test.ts`. |
| `name`, `color` fields | `13-14` | none | **Out of scope**: ORM fields; the color default is above. |
| `_name_uniq` constraint | `16-19` | `CARD_TAG_NAME_UNIQUE_MESSAGE` | **Ported, verified** as the English message; the unique index is storage. `tests/models.test.ts`. |

### `ir.model` and `utm.source` (`models/ir_model.py`, `models/utm_source.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `ir.model._delete_linked_campaigns` | `ir_model.py:7-11` | `campaignIdsOnRemovedModels` | **Ported, verified**: campaigns whose res_model is a removed model, in input order. The unlink is the caller's. `tests/models.test.ts`. |
| `utm.source._unlink_except_utm_source_marketing_card` | `utm_source.py:7-15` | `MARKETING_CARD_UTM_SOURCE_XML_ID`, `checkProtectedUtmSourceUnlink` | **Ported, verified**: the protected xml id and Odoo's English UserError message returned instead of raised. The `env.ref` lookup and unlink are the caller's. `tests/models.test.ts`. |

### `mailing.mailing` (`models/mailing_mailing.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_lang_get` | `12-14` | none | **Out of scope**: installed languages from the database. |
| `card_lang`, `card_requires_sync_count`, `card_campaign_id` fields | `16-21` | `computeCardLang`, `cardRequiresSyncCount` | **Ported, verified** for the language compute and the count; the ORM fields are not ported. `tests/mailing.test.ts`. |
| `_check_mailing_domain` | `23-31` | `checkMailingDomain` | **Ported, verified**: Odoo's English ValidationError message returned, or null. `tests/mailing.test.ts`. |
| `_check_mailing_lang` | `33-40` | `checkMailingLang` | **Ported, verified**: names every card mailing missing a language, with Odoo's bullets. `tests/mailing.test.ts`. |
| `_compute_mailing_model_id` | `42-46` | none | **Out of scope**: resolves an `ir.model` id from the campaign model. |
| `_compute_card_lang` | `48-54` | `computeCardLang` | **Ported, verified**: clear without a campaign, else keep or fall back to the env language. `tests/mailing.test.ts`. |
| `_compute_card_requires_sync_count` | `56-70` | `cardRequiresSyncCount` | **Ported, verified** as the formula (recipients minus up-to-date cards); the recipient search, card filter and draft check are the caller's. Odoo scenario: `test_campaign.py:55-148`. `tests/mailing.test.ts`. |
| `_onchange_card_campaign_id` | `72-77` | `campaignPreviewBodyArch` | **Ported, verified**: both generic URLs rewritten to the campaign preview endpoints. `tests/mailing.test.ts`. |
| `action_put_in_queue` | `79-87` | `cardsBeforeSendError` | **Ported, verified** for the guard message; scheduling is the caller's. `tests/mailing.test.ts`. |
| `action_send_mail` | `89-96` | `cardsBeforeSendError` | **Ported, verified** for the same guard; the send is out of scope. `tests/mailing.test.ts`. |
| `action_update_cards` | `98-108` | none | **Out of scope**: loops campaigns through `_update_cards` (ported) and returns a window action. |
| `_get_recipients_domain` | `110-119` | `filterRecipientIds` | **Ported, verified** for the added card condition; the full domain and search are the caller's. `tests/mailing.test.ts`. |

### `mail.compose.message` (`wizards/mail_compose_message.py`)

| Odoo 20 method or constant | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `CARD_IMAGE_URL` | `6` | `CARD_IMAGE_URL_SOURCE` | **Ported, verified**: the regex source. `tests/mailing.test.ts`. |
| `CARD_PREVIEW_URL` | `7` | `CARD_PREVIEW_URL_SOURCE` | **Ported, verified**: the regex source. `tests/mailing.test.ts`. |
| `_prepare_mail_values_dynamic` | `13-33` | `processGenericCardUrlBody` | **Ported** for the body replacement; the card search/grouping and assigning `body`/`body_html` are the caller's. `tests/mailing.test.ts` covers the replacement. |
| `_get_done_emails` | `35-39` | `shouldDedupeMailEmails` | **Ported, verified**: card campaign mails are not deduplicated by email address. `tests/mailing.test.ts`. |
| `_process_generic_card_url_body` | `41-61` | `processGenericCardUrlBody` | **Ported, verified**: order preserved, falsy bodies untouched, Markup attribute escaping. `tests/mailing.test.ts`. |

### HTTP controllers (`controllers/marketing_card.py`, `controllers/marketing_card_linkedin.py`)

| Odoo 20 method or constant | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SOCIAL_NETWORK_USER_AGENTS` | `marketing_card.py:7-20` | `SOCIAL_NETWORK_USER_AGENTS` | **Ported, verified**: the seven names in order. `tests/controllers.test.ts`. |
| `_is_crawler` | `marketing_card.py:23-29` | `isSocialCrawler` | **Ported, verified**: case-sensitive substring match. `tests/controllers.test.ts`. |
| `card_campaign_image` | `marketing_card.py:34-45` | `shareStatusOnCrawler` | **Ported, verified** for the share-status decision (a crawler marks a non-shared card shared). The image response and headers are out of scope. `tests/controllers.test.ts`. |
| `card_campaign_preview` | `marketing_card.py:48-64` | `shareStatusOnPreview` | **Ported, verified** for the share-status decision (an unset status becomes visited). The render and context are out of scope. `tests/controllers.test.ts`. |
| `card_campaign_redirect` | `marketing_card.py:66-115` | `planCardRedirect` | **Ported, verified**: target, record or base URL selection; the untracked record redirect with click tracking; the short URL fallback; previews never tracked. Creating the click is the caller's. `tests/controllers.test.ts`. |
| `_LINKEDIN_SHARE_CALLBACK_PATH` | `marketing_card_linkedin.py:15` | `LINKEDIN_SHARE_CALLBACK_PATH` | **Ported, verified**. `tests/linkedin.test.ts`. |
| `linkedin_share_start` | `marketing_card_linkedin.py:18-43` | `buildLinkedinShareOffsiteUrl` | **Ported, verified** for the offsite fallback URL and its query order; the OAuth URL builder is below. The redirects and the image check are the caller's. `tests/controllers.test.ts`. |
| `linkedin_share_callback` | `marketing_card_linkedin.py:45-87` | `planLinkedinCallback` | **Ported, verified** for the missing/error/success branches and whether the code is exchanged. Exchange, user info and rendering are the caller's. `tests/linkedin.test.ts`. |
| `linkedin_post_card` | `marketing_card_linkedin.py:89-99` | `linkedinHeaders`, `buildLinkedinUgcPostPayload` | **Ported, verified** for the token check and post payload; the HTTP call and redirect are the caller's. `tests/linkedin.test.ts`. |
| `_get_linkedin_card_share_redirect_uri` | `marketing_card_linkedin.py:101-104` | none | **Out of scope**: joins the request root with the callback path. |

### LinkedIn API (`utils/linkedin_api.py`)

| Odoo 20 method or constant | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `API_ENDPOINT`, `OAUTH_ENDPOINT` | `15-16` | `LINKEDIN_API_ENDPOINT`, `LINKEDIN_OAUTH_ENDPOINT` | **Ported, verified**. `tests/linkedin.test.ts`. |
| `__init__` | `18-30` | none | **Out of scope**: `ir.config_parameter` reads for own-account or IAP credentials. |
| `_get_headers` | `32-37` | `linkedinHeaders`, `LINKEDIN_MISSING_TOKEN_MESSAGE` | **Ported, verified**: the bearer header, null when missing, and the English message. `tests/linkedin.test.ts`. |
| `get_authorization_url` | `39-68` | `buildLinkedinAuthorizationUrl` | **Ported, verified** for the own-account consent URL. The IAP HTTP branch is a Gap; the caller redirects. `tests/linkedin.test.ts`. |
| `fetch_access_token` | `70-98` | `buildLinkedinAccessTokenParams` | **Ported, verified** for the form parameters; the POST, JSON error handling and token assignment are the caller's. `tests/linkedin.test.ts`. |
| `get_user_info` | `100-108` | none | **Out of scope**: an HTTP GET. |
| `upload_image` | `110-146` | `buildLinkedinUploadRegistrationPayload`, `linkedinUploadValues`, `isLinkedinImageTooLarge`, `LINKEDIN_IMAGE_MAX_BYTES` | **Ported, verified** for the registration payload, the upload URL/image urn extraction and the exclusive 100MB guard. The HTTP calls are the caller's. The oversized message uses Odoo's `human_size`, which is a Gap. `tests/linkedin.test.ts`. |
| `post_image` | `148-190` | `buildLinkedinUgcPostPayload` | **Ported, verified**: the public single-image UGC payload, optional description and empty commentary. Upload and POST are the caller's. `tests/linkedin.test.ts`. |

### Frontend interaction (`static/src/interactions/linkedin_message_editor.js`)

| Odoo 20 member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `selector`, `dynamicContent` selectors | `7-11` | `LINKEDIN_COMPOSER_SELECTOR`, `LINKEDIN_TEXTAREA_SELECTOR` | **Ported, verified** as configuration strings. `tests/linkedin.test.ts`. |
| `onTextInput` minimum height | `17-20` | `LINKEDIN_TEXTAREA_MIN_HEIGHT` | **Ported, verified** as 128. `tests/linkedin.test.ts`. |
| `onSubmitForm`, `onTextInput` handlers and registration | `13-25` | none | **Out of scope**: DOM loading effects and autoresize in the browser. |

### Manifest (`__manifest__.py`)

| Odoo 20 field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `depends` | `6` | none | **Out of scope**: the tier order in `.dependency-cruiser.cjs` represents the dependency; the modules themselves are unported or outside this slice. |
| `data`, `demo`, `assets`, `application`, `author`, `license`, `other_files` | `7-38` | none | **Out of scope**: views, security, demo data, assets and the UTM source data file. |

## Odoo test coverage

`tests/test_campaign.py` (and `tests/common.py`) at the pin:

| Odoo test | Status |
| --- | --- |
| `TestMarketingCardMail.test_campaign_send_mailing` (`:55-148`) | **Ported in part**: the sync-count and language-change expectations in `tests/mailing.test.ts`. Mail gateway, query counts, card creation and rendering are out of scope or Gaps. |
| `TestMarketingCardMail.test_campaign_send_mailing_with_duplicates` (`:150-179`) | **Ported in part**: the no-dedupe-by-email decision. Batch sending is out of scope. |
| `TestMarketingCardRender.test_campaign` (`:184-271`) | **Ported in part**: the element values in `tests/card-render.test.ts` and the model-change refusal in `tests/card-campaign.test.ts`. Image rendering, preview card creation and access rights are Gaps. |
| `TestMarketingCardRender.test_empty_path` (`:273-285`) | **Ported, verified**: an empty dynamic path is false. `tests/card-render.test.ts`. |
| `TestMarketingCardRender.test_fetch_datetime` (`:287-320`) | **Ported, verified**: UTC 12:00 becomes 14:00 in Brussels and 21:00 in Tokyo. `tests/card-render.test.ts`. |
| `TestMarketingCardRouting.test_campaign_stats_update` (`:325-393`) | **Ported in part**: share-status transitions and the redirect plan in `tests/controllers.test.ts`. The HTTP routes and ORM counters are out of scope. |
| `TestMarketingCardRouting.test_campaign_stats_multi_lang_overlap` (`:395-438`) | **Ported, verified**: the 20/18/10, 20/18/15, 20/20/16 and unchanged final counts. `tests/card-campaign.test.ts`. |
| `TestMarketingCardSecurity.test_campaign_field_paths` (`:444-495`) | **Gap**: access rights and field-level security. |
| `TestMarketingCardSecurity.test_campaign_ownership` (`:497-509`) | **Gap**: record rules and ownership. |
| `TestMarketingCardSecurity.test_mail_render_security_body_html` (`:511-530`) | **Gap**: QWeb render security. |
| `TestMarketingCardSecurity.test_mail_render_security_render_field_write_access` (`:532-540`) | **Gap**: access rights on rendered fields. |

## Gaps

- **Storage**: the `card.card`, `card.campaign`, `card.campaign.tag`, `card.template` models, their relations, constraints and indexes have no `pkg-db` schema, and the `mailing.mailing` card columns are absent. Only the pure defaults, selection maps, field lists and constraint messages are ported.
- **Image rendering**: `_run_image_engine` (wkhtmltopdf), the preview image compute, binary attachments and the render error handling behind `_get_image_bin` and `_compute_image_preview`.
- **Rendering and templates**: QWeb views, frontend templates, the mailing default body from `_action_share_get_default_body`, report layouts and translations.
- **HTTP and controllers**: the card image, preview and redirect responses; the LinkedIn OAuth redirects and composer rendering; the callback exchange and user-info display.
- **Mail pipeline**: mailing preparation, per-recipient card creation, `body`/`body_html` assignment, the mail gateway, batch sending and query-count behavior.
- **Link tracking**: creating the `link.tracker` on campaign create, writing it on `target_url` changes, the short URL and the click creation.
- **LinkedIn network**: the IAP authorization branch, the access-token POST, `get_user_info`, image upload and post requests.
- **Access control**: security groups, record rules, `_check_access_right_dynamic_template` (a deliberate no-op delegated to `card.template`) and the rendered-field write checks.
- **Languages**: the installed-language selections for cards and mailings.
- **Formatting**: Odoo's `human_size` in the oversized-image error message.
- **Browser interaction**: the composer submit loading effect and the textarea autoresize handlers.

## Intentional differences

- Odoo's `False` is `false`; recordsets become plain values or plans, and ids are numbers.
- Validation and user errors are returned as Odoo's English message strings, not raised; the caller raises.
- `randint` is a uniform draw in `[0, 1)` supplied by the caller.
- The datetime timezone shift uses `Intl` and treats the input Date's UTC components as Odoo's naive datetime.
- The `DISTINCT ON (card.res_id)` pick is reproduced across campaigns, as the SQL does; ties keep the first input because SQL leaves them unspecified.
- Set differences return first-seen order, while Python set order is unspecified.

## Evidence

- Odoo 20 source: `odoo-old/addons/marketing_card/` at `67611077d3ee`, including `models/`, `controllers/`, `utils/`, `wizards/`, `static/src/interactions/linkedin_message_editor.js` and `tests/test_campaign.py`.
- Rewrite: `packages/addon-marketing-card/index.ts`, its `lib/` and the tests under `packages/addon-marketing-card/tests/`.