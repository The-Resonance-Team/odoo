# Snailmail

## Scope

Odoo 20 `snailmail` posts documents as physical letters through the IAP
Snailmail (Pingen) service: it renders a report PDF, creates a
`snailmail.letter`, sends it, tracks its state through IAP and a signed
webhook, and surfaces failures in the mail UI.

This slice ports the pure behavior into `packages/addon-snailmail`: one root
entry point, `packages/addon-snailmail/index.ts`, with `lib/` private. Tests
import only that root file. The package imports no addon at all, so
`.dependency-cruiser.cjs` places `addon-snailmail` in tier 1 next to
`addon-base`; Odoo's manifest depends on `mail` and `iap_mail`, but this port
does not import those packages and therefore does not need their tier.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/snailmail/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-snailmail` and unit-tested; it
does not mean the ORM wiring, SQL, fields, indexes, access rules, views,
assets, controllers, translations or DML around it are ported. Odoo `False`
is `null` or `false` in the port.

## Method mapping

### `country_utils.py`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `SNAILMAIL_COUNTRIES` | `1-255` | `SNAILMAIL_COUNTRIES` | **Ported, verified**: all 254 entries are kept; the DE, US, CH, RE, CI and XZ names are asserted. |

### `res.partner` (`models/res_partner.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `write` address propagation | `12-26` | `extractLetterAddressValues`, `LETTER_ADDRESS_UPDATE_STATES` | **Ported, verified** for the decision: only the six address fields present in `vals` are kept, and only `pending`/`error` letters follow the partner. The letter search and write are a Gap. |
| `country_name` | `28-37` | `computeSnailmailCountryName` | **Ported, verified**: a known code under `snailmail_layout` returns its English name, anything else the fallback. The country lookup and context are the caller's. |
| `_get_address_format` | `39-50` | `computeSnailmailAddressFormat` | **Ported, verified**: the German street/street2 join, the non-German street-line join and the `super()` fallback (passed in as `fallbackFormat`). |

### `res.company` and `res.config.settings`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `snailmail_color`, `snailmail_cover`, `snailmail_duplex` defaults | `models/res_company.py:10-12` | `SNAILMAIL_COMPANY_DEFAULTS` | **Ported, verified**: true/false/false. The field schema is out of scope. |
| `res.config.settings` related fields | `models/res_config_settings.py:9-11` | none | **Out of scope**: transient settings schema over the company fields above. |

### `mail.notification` (`models/mail_notification.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `notification_type` selection_add | `9` | `SNAILMAIL_NOTIFICATION_TYPE` | **Ported, verified**: value, label and cascade delete. The `ondelete` hook is out of scope. |
| `letter_id` field | `10` | none | **Out of scope**: schema and relation. |
| `failure_type` selection_add | `11-18` | `SNAILMAIL_FAILURE_TYPES` | **Ported, verified**: the seven values and labels in source order. The field schema is out of scope. |

### `mail.message` (`models/mail_message.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `snailmail_error` compute | `8-10`, `16-20` | `computeSnailmailError` | **Ported, verified**: only a snailmail message with a first letter in error is flagged. |
| `_search_snailmail_error` | `22-25` | `searchSnailmailError` | **Ported, verified**: `in` returns the two-leaf `&` domain with the caller's user id; any other operator is not implemented (`null`). The operand is ignored, as in the source. |
| `letter_ids` field | `11` | none | **Out of scope**: schema and inverse relation. |
| `message_type` selection_add | `12-15` | `SNAILMAIL_MESSAGE_TYPE` | **Ported, verified**: value, label and the `' comment'` ondelete fallback (leading space included). The lambda write is out of scope. |
| `cancel_letter` | `27-28` | `planCancel` | **Gap**: the method delegates to `snailmail.letter.cancel`, whose values are ported by `planCancel`; the ORM write is not. |
| `send_letter` | `30-31` | `planPrintStart`, `planPrintResponse` | **Gap**: delegates to `_snailmail_print`, whose plans are ported; the IAP call and writes are not. |

### `mail.thread` (`models/mail_thread.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_notify_cancel_snail` | `11-18` | `cancelSnailLettersDomain` | **Ported, verified**: the domain keeps letters not `sent`/`canceled`/`pending`, by author and model. The search and cancel are a Gap. |
| `notify_cancel_by_type` | `20-25` | `shouldCancelSnailNotifications` | **Ported, verified**: only `snail` cancels letters. The `super()` call and return value are out of scope. |

### `ir.actions.report` (`models/ir_actions_report.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `retrieve_attachment` | `7-12` | `shouldRetrieveAttachment` | **Ported, verified**: a snailmail layout never reuses a rendered attachment. |
| `get_paperformat` | `14-21` | `selectPaperformat` | **Ported, verified**: under a snailmail layout the euro format is used unless the current one already is the German DIN format. |

### `snailmail.letter` (`models/snailmail_letter.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `DEFAULT_ENDPOINT`, `PRINT_ENDPOINT`, `DEFAULT_TIMEOUT` | `20-22` | same names | **Ported, verified**: the three constants. |
| `WEBHOOK_SIGNING_KEY_PARAM` | `23` | `WEBHOOK_SIGNING_KEY_PARAM` | **Ported, verified**. |
| `ERROR_CODES` | `25-35` | `ERROR_CODES` | **Ported, verified**: the eight codes in source order. |
| field defaults and selections | `41-80` | `LETTER_STATE_SELECTION`, `DEFAULT_LETTER_STATE`, `SNAILMAIL_COMPANY_DEFAULTS` | **Ported, verified** for the state selection, its `pending` default and the copied company defaults. The field schema, relations and `ondelete` are out of scope. |
| `_compute_display_name` | `82-88` | `computeLetterDisplayName` | **Ported, verified**: `<attachment> - <partner>` when there is an attachment, the partner name otherwise. |
| `_compute_reference` | `90-93` | `computeLetterReference` | **Ported, verified**: `model,res_id`. |
| `create`: message post and address snapshot | `96-115` | `buildLetterAddressSnapshot` | **Ported, verified** for the snapshot of the six partner fields. The `message_post` is a Gap. |
| `create`: notification values | `117-130` | `planLetterNotification` | **Ported, verified**: a ready, already read, snail notification. The create is a Gap. |
| `create`: attachment access check | `131` | none | **Gap**: `attachment_id.check_access('read')` is `ir.attachment` access behavior. |
| `write` attachment check | `132-137` | none | **Gap**: same access check on write. |
| `_onchange_attachment_id` | `138-140` | none | **Gap**: same access check on change. |
| `_generate_report_pdf` | `142-152` | `selectReportNameSource`, `computeReportFilename` | **Ported, verified** for the name-source decision and the `pdf` filename. `safe_eval` and the QWeb render are Gaps. |
| `_fetch_attachment` | `154-194` | `isSupportedPaperformat`, `needsStandardReportLayout` | **Ported, verified** for the A4 check and the six layouts that are swapped for the standard one. Rendering, the layout write/restore, the attachment create and the base64 are Gaps. |
| `_count_pages_pdf` | `196-203` | `countPdfPages` | **Ported, verified**: the last `/Count <n>` wins, zero without one. |
| `_get_webhook_path` | `205-206` | `WEBHOOK_PATH` | **Ported, verified**: constant `/webhook/snailmail/1`. |
| `_get_or_create_webhook_signing_key` | `208-215` | `isWebhookSigningKeyConfigured`, `WEBHOOK_SIGNING_KEY_BYTES`, `WEBHOOK_SIGNING_KEY_LENGTH` | **Ported, verified** for the configured-key decision and the `token_hex(16)` shape (32 hex characters). The config read/generate/write is a Gap. |
| `_snailmail_create` | `217-338` | `planLetterDocument`, `computePrintOptions`, `PRINT_BATCH` | **Ported, verified** for the recipient-name error, the attachment error, both address dicts, the estimate/print documents, the DIN 5008 flag, the first-letter options and the EUR currency. The account token, database uuid, webhook key, attachment fetch and the IAP request are Gaps. |
| `_get_error_message` | `340-357` | `getSnailmailErrorMessage` | **Ported, verified**: every handled code, the credit link interpolation and the unknown fallback for unhandled codes. Translation and the link lookup are the caller's. |
| `_get_failure_type` | `359-371` | `getSnailmailFailureType` | **Ported, verified**: the five mapped errors and `sn_error` otherwise. |
| `_snailmail_print` | `373-380` | `splitLettersByAddress`, `shouldPrintLetters` | **Ported, verified**: complete addresses go to the valid set and only they print, and only when `immediate` is set. The writes and commits are Gaps. |
| `_snailmail_print_invalid_address` | `382-395` | `planInvalidAddressUpdate` | **Ported, verified**: the error letter values and the exception notification values. The writes and bus notification are Gaps. |
| `_snailmail_print_valid_address` | `397-456` | `planPrintResponse`, `computeLetterAcceptedNote` | **Ported, verified**: sent documents become processed letters, failures map their error code, message and failure type, and the success/credit notification counts. The IAP jsonrpc, writes and notification update are Gaps. |
| `snailmail_print` | `458-467` | `planPrintStart`, `shouldPrintSingleLetter` | **Ported, verified**: the pending/ready reset and the single-letter decision. The writes are Gaps. |
| `cancel` | `469-474` | `planCancel` | **Ported, verified**: canceled letter and notification values. The writes are Gaps. |
| `_snailmail_cron` | `476-491` | `cronLettersDomain`, `shouldStopCronAfter` | **Ported, verified**: the pending/retryable-error domain and the credit-error stop. The loop, prints and commits are Gaps. |
| `_is_valid_address` | `493-497` | `isLetterAddressComplete` | **Ported, verified**: street, city, zip and country are all required. |
| `_get_cover_address_split` | `499-502` | `computeCoverAddressSplit` | **Ported, verified** by the Odoo `test_cover_address_split_germany` cases; the non-German branch splits the caller's display name. |
| `_snailmail_cover_address_split_de` | `504-512` | `computeCoverAddressSplit` | **Ported, verified**: street/street2 joined by ` // `, zip/city on one line, country name, empty lines dropped. |
| `_append_cover_page` | `514-548` | `computeCoverAddress` | **Ported, verified** for the address lines: the first line is the partner name, else its parent's, else the display line, and lines are joined by `<br/>`. The reportlab page drawing and PDF merge are a Gap. |
| `_overwrite_margins` | `550-596` | none | **Gap**: reportlab/PyPDF page and margin drawing. |

### Snailmail webhook (`controller/snailmail_webhook.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `LETTER_STATUS_MAPPING` | `14-17` | `LETTER_STATUS_MAPPING` | **Ported, verified**: both English source messages. Translations are the caller's. |
| `snailmail_webhook` | `20-82` | `decideWebhookRequest`, `parseWebhookEvent`, `planWebhookUpdate`, `WEBHOOK_ACCEPTED_RESPONSE` | **Ported, verified** for the decision order and every rejection case of the Odoo `test_webhook_error_management` (bad event type, bad signature, missing letter_id, missing status, unknown letter, empty payload), plus the record lookup and both update plans. The HTTP route, JSON parsing, `not_found`, record searches, writes and response object are Gaps. |
| `_check_signature` | `84-94` | `checkWebhookSignature`, `WEBHOOK_SIGNATURE_HEADER`, `WEBHOOK_SIGNATURE_LENGTH` | **Ported, verified**: missing token, missing or non-64-character signature, a wrong digest and the HMAC-SHA256 of the raw body (text or binary) in constant time. |

### Frontend JavaScript (`static/src`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `Notification.icon` | `core/notification_model_patch.js:7-12` | `computeNotificationIcon` | **Ported, verified**: `send` for snail. |
| `Notification.statusIcon` | `core/notification_model_patch.js:14-29` | `computeNotificationStatusIcon` | **Ported, verified** for every snail status and the non-snail fallback; the Odoo message tests assert sent, canceled and ready. |
| `Notification.statusIconClass` | `core/notification_model_patch.js:31-35` | `computeNotificationStatusIconClass` | **Ported, verified**: red for `sent`/`ready`/`canceled`. The source patch ignores the notification type and so does the port. |
| `Notification.failureMessage` | `core/notification_model_patch.js:37-55` | `computeNotificationFailureMessage` | **Ported, verified** for all seven snail failure types and the fallback; the Odoo message tests assert price, credit, trial, format and fields. |
| `Notification.statusTitle` | `core/notification_model_patch.js:57-75` | `computeNotificationStatusTitle` | **Ported, verified** for every snail status and the non-snail fallback; the Odoo message tests assert Sent, Cancelled and Awaiting Dispatch. |
| `Failure.iconSrc` | `core/failure_model_patch.js:6-10` | `computeFailureIconSrc` | **Ported, verified**: the snailmail failure image for snail. |
| `Failure.body` | `core/failure_model_patch.js:12-22` | `computeFailureBody` | **Ported, verified** by the Odoo messaging menu texts: a single notification on a thread names the record, otherwise the generic text. |
| `MessagingMenu.openFailureView` | `messaging_menu/messaging_menu_patch.js:7-27` | `buildFailureViewAction` | **Ported, verified** for the action dict the Odoo grouped-notifications test asserts (name, type, view mode, views, target, model and domain). The `newWindow` option and the menu close are Gaps. |
| `MessagingMenu.getFailureNotificationName` | `messaging_menu/messaging_menu_patch.js:29-34` | `computeFailureNotificationName` | **Ported, verified**: `Snailmail Failure: <model>`, as the Odoo test asserts. |
| message and popover components | `core_ui/message_patch.js:1-9`, `core_ui/snailmail_notification_popover.js:1-5` | none | **Gap**: component registration. |
| popover template | `core_ui/snailmail_notification_popover.xml` | none | **Gap**: QWeb template. |

### Data, views, assets, security and translations

| Odoo 20 item | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| cron record | `data/snailmail_data.xml` | `cronLettersDomain`, `shouldStopCronAfter` | **Gap**: the cron record itself; the cron decision is ported. |
| IAP service data | `data/iap_service_data.xml` | none | **Gap**: data records. |
| views and report assets | `views/` | none | **Gap**: XML views and asset bundles. |
| security | `security/ir.access.csv` | none | **Gap**: access rights. |
| translations | `i18n/` | none | **Gap**: translations; only English source strings are returned. |

## Gaps

- **ORM and storage**: the `snailmail.letter` model and table, its fields and
  relations, computes/depends/store wiring, `message_post`, the notification
  create, record rules, access rights, defaults stored per user and the
  attachment access checks.
- **HTTP**: the `/webhook/snailmail/1/<event_type>` route, JSON parsing,
  404 responses, the response object and CSRF/session handling.
- **IAP**: the account token, the print jsonrpc call, the credit URL lookup,
  the success/credit/no-credit notifications and the timeout config.
- **PDF**: report rendering, paperformat/layout swapping, `safe_eval` of the
  report name, reportlab cover page and margin drawing, PyPDF merging, base64
  encoding and attachment creation.
- **Configuration**: the `snailmail.endpoint`, `snailmail.timeout` and
  `snailmail.webhook_signing_key` config parameters, and the signing key
  generation.
- **Mail UI**: component registration, QWeb templates, assets, translations,
  and the message/notification bus updates.
- **Frontend action wiring**: opening the failure action in a new window and
  closing the messaging menu.

## Intentional differences

- Odoo `False` becomes `null` (or `false`) and snake_case dict keys become
  camelCase TypeScript fields.
- `computeSnailmailAddressFormat` receives `super()._get_address_format()` as
  `fallbackFormat` instead of resolving the country format itself.
- `getSnailmailErrorMessage` receives the credit URL as a parameter; Odoo
  calls `iap.account.get_credits_url`.
- `planLetterDocument` returns `pages: false` for a print: the source writes
  `route == 'estimate' and _count_pages_pdf(...)` there, which is False on the
  print route, and the estimate route returns before it.
- `parseWebhookEvent` requires `letter_id` and `status` to be truthy and
  stringifies them; Odoo passes the raw values to the search.
- `planPrintResponse` tolerates a missing `error` (or `reason` on a non-200
  response) and uses the unknown error message; Odoo raises `KeyError`.
- `countPdfPages` accepts text or bytes and decodes bytes as latin1; the regex
  is the same.
- `computeNotificationStatusIconClass` keeps the source quirk of coloring any
  notification type with a `sent`/`ready`/`canceled` status red.
- No translation: every message is the English source string.

## Verified versus unknown

**Verified** by `packages/addon-snailmail/tests/` (110 tests across ten files):
the country map, partner country names and address formats, address
propagation, letter selections/defaults/computes, PDF page count, address
completeness, cover address lines (including the Odoo German test cases),
document planning, print options, report/paperformat decisions, error messages
and failure types, the send/cancel/cron plans, the print response plan, webhook
signatures and every Odoo webhook error case, mail message/thread helpers, and
the frontend getters and failure action. Expected values are transcribed from
the Odoo source and the named Odoo Python and JavaScript tests; no
differential run against a live Odoo is included.

**Unknown**: everything in the Gaps section, in particular the ORM wiring,
IAP responses, PDF output, the webhook HTTP behavior, translations and the
mail UI. Python `%`-formatted address templates and JavaScript string
formatting are only compared for the templates the source uses.

## Evidence

`odoo-old/addons/snailmail/country_utils.py`, `models/`,
`controller/snailmail_webhook.py`, `static/src/`, `static/tests/`,
`tests/test_snailmail_letter.py`, `tests/test_snailmail_webhook.py`,
`tests/test_attachment_access.py`, `tests/common.py`, and the tests under
`packages/addon-snailmail/tests/`.