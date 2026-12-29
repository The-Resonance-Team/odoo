# SMS Twilio

## Scope

Odoo 20 `sms_twilio` (Twilio SMS) adds Twilio as an SMS provider: a company
chooses between the IAP service and Twilio, stores its Account SID and auth
token, and manages the Twilio numbers used as senders. It also maps Twilio
send and webhook responses to the SMS failure types and notification states,
and signs/checks the status callback.

This slice adds the pure behavior in `packages/addon-sms-twilio`: one root
entry point, `packages/addon-sms-twilio/index.ts`, with `lib/` private. Tests
import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-sms-twilio` sits in tier 5, above
`addon-sms` (tier 4) and `addon-phone-validation` (tier 2), matching the
`sms_twilio` manifest dependency (`sms`) and its `phone_validation` import.
The package declares workspace dependencies on both: `addon-sms` for the SMS
state type, the base API provider choice and the base batch size, and
`addon-phone-validation` for the region-code lookup of an imported number.

Out of scope: views, assets, security, i18n, `data/neutralize.sql`, the
controller route, and ORM/DML. The models and fields (credentials, related
fields, `sms.twilio.number`, `sms.tracker.sms_twilio_sid`) are gaps: their
storage belongs to the schema layer, and only the decisions that read them are
ported as plain values.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sms_twilio/` unless stated otherwise). Line numbers
are that checkout's.

"Ported, verified" means the entry point is in `addon-sms-twilio` and a test
in `packages/addon-sms-twilio/tests/` asserts it; the counts are in the
Verified section. It never means the ORM wiring, HTTP calls or the controller
are ported.

## Method mapping

### `res.company` (`models/res_company.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sms_provider` selection and default | `12-19` | `SMS_PROVIDER_SELECTION`, `DEFAULT_SMS_PROVIDER` | **Ported, verified**: the two labels in declaration order and the `iap` default. `tests/res-company.test.ts`. |
| `sms_twilio_account_sid`, `sms_twilio_auth_token` | `20-21` | none | **Gap**: stored Char fields restricted to `base.group_system`. The values are inputs of `assertTwilioAccountSid` and of the callback signature. |
| `sms_twilio_number_ids` | `22` | none | **Gap**: One2many storage. The from-number selection reads the numbers as plain values. |
| `_get_sms_api_class` | `24-28` | `getSmsApiProviderForCompany` | **Ported, verified**: `twilio` for a Twilio company, otherwise the base choice composed from `getSmsApiProvider` (addon-sms, the IAP provider). |
| `_assert_twilio_sid` | `30-36` | `validateTwilioAccountSid`, `assertTwilioAccountSid` | **Ported, verified**: 34 characters, `AC` prefix, 32 alphanumeric characters after it, the first failing check winning, both English messages kept. |
| `_action_open_sms_twilio_account_manage` | `38-47` | `buildManageTwilioSmsAction` | **Ported, verified**: the window action dict (name, model, no res_id, context, form view, target new). |

### `res.config.settings` (`models/res_config_settings.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sms_provider` related field | `7` | none | **Gap**: a related field on `company_id.sms_provider`, required, readonly=False. |
| `action_open_sms_twilio_account_manage` | `9-10` | `buildManageTwilioSmsAction` | **Ported, verified**: it delegates to the company action, which is tested. |

### `sms.composer` (`models/sms_composer.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_prepare_mass_sms_values` | `7-16` | `planMassSmsRecordCompanies` | **Ported, verified**: per record, `company_id` when the model has it, else `record_company_id`, else the current company; an unset company field stays empty (Odoo False). The write of the prepared values is the caller's. |

### `mail.notification` (`models/mail_notification.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `failure_type` `selection_add` | `7-15` | `TWILIO_FAILURE_TYPE_SELECTION` | **Ported, verified**: the five entries, including the source's trailing quote in `Authentication Error"`. The base selection and the field storage are not this addon's. |

### `sms.sms` (`models/sms_sms.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sms_twilio_sid` related field | `9` | none | **Gap**: related Char through `sms_tracker_id`; the tracker writes are planned by `planSmsCallResultHook`. |
| `record_company_id` field | `10` | none | **Gap**: Many2one storage. Its create default is ported. |
| `failure_type` `selection_add` | `11-19` | `TWILIO_FAILURE_TYPE_SELECTION` | **Ported, verified**: same five entries as `mail.notification`. |
| `create` | `24-28` | `resolveRecordCompanyId` | **Ported, verified**: an explicit `record_company_id` is kept, the current company is the default. The cron trigger and the ORM create stay in the caller. |
| `_split_by_api` | `33-48` | `planSmsSplitByApi` | **Ported, verified**: SMS grouped by company, one Twilio batch per Twilio company in first-seen order, every other SMS collected for the base API. Constructing the API and setting the company on it is the caller's. |
| `_get_sms_company` | `50-51` | `resolveSmsCompanyId` | **Ported, verified**: message `record_company_id`, then SMS `record_company_id`, then the base fallback (the current company). |
| `_get_send_batch_size` | `53-57` | `getSmsSendBatchSize` | **Ported, verified**: with any Twilio company, `sms_twilio.session.batch.size` or 10; otherwise the base `sms.session.batch.size` or 500 (addon-sms `getSendBatchSize`). |
| `_handle_call_result_hook` | `59-76` | `planSmsCallResultHook` | **Ported, verified**: Twilio SMS filtered by company provider, grouped by uuid, the Twilio sid written on the matching trackers, the other SMS returned for the base hook. The writes, and the base no-credit bus notification, stay in the caller (addon-sms). |

### `sms.tracker` and `sms.twilio.number`

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sms.tracker.sms_twilio_sid` | `models/sms_tracker.py:7-8` | none | **Gap**: stored readonly Char. The value written on it is planned by `planSmsCallResultHook`. |
| `sms.twilio.number` fields | `models/sms_twilio_number.py:9-16` | none | **Gap**: company/sequence/number/country storage, defaults, `_order` and the related country code. |
| `_compute_display_name` | `models/sms_twilio_number.py:18-20` | `formatTwilioNumberDisplayName` | **Ported, verified**: `"<number> (<country name>)"`. |

### `tools/sms_twilio.py`

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `get_twilio_from_number` | `10-21` | `selectTwilioFromNumber` | **Ported, verified**: the number of the destination country, else the first; an empty company number list or an unknown country code keeps the first record (null when empty). The country lookup (`phone_get_country_code_for_number`) is the caller's, provided by addon-phone-validation `getRegionData`. Odoo test cases `test_manage_action_send_test_from_number` are covered: Belgium, United States, no match, no number. |
| `get_twilio_status_callback_url` | `24-26` | `buildTwilioStatusCallbackUrl` | **Ported, verified**: the base URL joined with `/sms_twilio/status/<uuid>`. |
| `generate_twilio_sms_callback_signature` | `29-42` | `generateTwilioSmsCallbackSignature` | **Ported, verified**: HMAC-SHA1 over the callback URL plus the key-sorted `key+value` parameters, base64 encoded, with a Python-computed vector. The company and uuid are resolved by the caller through the URL builder; the auth token is a plain value. |

### `tools/sms_api.py`

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `PROVIDER_TO_SMS_FAILURE_TYPE` | `12-19` | `TWILIO_PROVIDER_TO_SMS_FAILURE_TYPE` | **Ported, verified**: the base map (sms/tools/sms_api.py:37-41) plus the Twilio entries, including the source's `twilio_authentication` to `sms_credit` mapping. |
| `_sms_twilio_send_request` | `21-40` | `buildTwilioSendRequestData` | **Ported, verified** for the request values: `From` (`''` when the number is missing, never `False`), `To`, `Body`, `StatusCallback`. Its two preconditions are `assertTwilioAccountSid` and `selectTwilioFromNumber`. **Gap**: the HTTP POST, the basic auth and the timeout. |
| `_send_sms_batch` | `42-79` | `planTwilioSendResult` | **Ported, verified** for the per-response decision: the `server_error` fallback, the failure type mapped from the error code, the reason precedence (message, error message, failure type message), the state set to the failure type, and the success with the Twilio sid. **Gap**: the session, the message/number loop and the uuid field. |
| `_twilio_error_code_to_odoo_state` | `81-102` | `mapTwilioErrorCodeToFailureType` | **Ported, verified**: every branch (21211/21614/21265, 21604, 21266, 21603, 21608, 21609, 20003), the `unknown` fallback, the `code` then `error_code` read, and the strict numeric comparison that leaves a string code unmapped, as Python's tuple membership does. |
| `_get_sms_api_error_messages` | `104-120` | `TWILIO_SMS_ERROR_MESSAGES`, `getTwilioSmsErrorMessage` | **Ported, verified**: all ten messages; `sms_credit` is mapped as a failure type but has no message, as in the source. |

### `controllers/controllers.py`

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `TWILIO_CODE_TO_FAILURE_TYPE` | `9-18` | `TWILIO_CODE_TO_FAILURE_TYPE` | **Ported, verified**: all seven codes. |
| `TWILIO_TO_SMS_STATE_ERRORS` | `20-23` | `TWILIO_TO_SMS_STATE_ERRORS` | **Ported, verified**: failed and undelivered map to error. |
| `TWILIO_TO_SMS_STATE` | `25-37` | `TWILIO_TO_SMS_STATE` | **Ported, verified**: the nine statuses plus the error ones. |
| `update_sms_status` uuid check | `46-49` | `isValidSmsUuid` | **Ported, verified**: 32 lowercase hex characters, a bad uuid meaning 404. |
| `update_sms_status` status check | `52-54` | `mapTwilioStatusToSmsState` | **Ported, verified**: an unknown status returns null (404); an own-property check avoids prototype keys. |
| `update_sms_status` signature check | `56-59`, `78-86` | `isValidTwilioSignature` | **Ported, verified**: constant-time comparison of the computed and received `X-Twilio-Signature`. The expected signature is generated by `generateTwilioSmsCallbackSignature`. **Gap**: the sms/company search, the form/header extraction and the 404 response. |
| `update_sms_status` tracker search | `62-65` | none | **Gap**: the `sms.tracker` search on `sms_uuid` and the early return when missing. |
| `update_sms_status` tracker update | `67-74` | `resolveTwilioFailureType`, `mapTwilioStatusToSmsState` | **Ported, verified** for the two decisions: the mapped ErrorCode, null for failed, `not_delivered` otherwise, and the status-to-state map. The tracker and notification writes are addon-sms plans (`planProviderErrorUpdate`, `planTrackerStateUpdate`); their ORM side effects are gaps. |

### `sms.twilio.account.manage` wizard (`wizard/sms_twilio_account_manage.py`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| related fields | `16-21` | none | **Gap**: company, provider, SID, token, numbers and the test number. |
| `action_reload_numbers` | `23-72` | `planTwilioReload`, `planTwilioNumberImport`, `assertTwilioAccountSid` | **Ported, verified** for the response decisions (request error and Twilio error notifications, incoming numbers), the import plan (unlink all, skip duplicates within the response, resolve each country code) and the window action. **Gap**: the HTTP GET, the `res.country` search, the unlink and creates. |
| `action_send_test` | `74-100` | `assertTestSmsNumber`, `planTestSmsNotification`, `selectTwilioFromNumber` | **Ported, verified** for the required test number, the sender choice and the notification message/type decisions (success, known failure, unknown). **Gap**: creating the composer and sending it (addon-sms), and the `display_name` of an empty number (Odoo prints `False`; the caller formats it). |
| `action_save` | `102-103` | `buildCloseWindowAction` | **Ported, verified**: the close action. |
| `_display_notification` | `105-114` | `buildDisplayNotification` | **Ported, verified**: the notification action, `Twilio SMS` title, non-sticky. |

### JavaScript (`static/src/core/notification_model.js`)

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `failureMessage` patch | `6-23` | `TWILIO_FAILURE_MESSAGES`, `getTwilioFailureMessage` | **Ported, verified**: the five messages and the fall-through (undefined) for anything else. The `patch` and the asset bundling are out of scope. |

### Non-behavior files

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| manifest | `__manifest__.py` | none | **Out of scope**: `depends ['sms']`, data files and the backend asset list. The tier order represents the dependency. |
| views | `views/` | none | **Out of scope**: QWeb/XML UI. |
| security | `security/ir.access.csv` | none | **Out of scope**: access rules belong to the authorization layer. |
| translations | `i18n/` | none | **Out of scope**: English source texts are kept in the pure helpers. |
| neutralize data | `data/neutralize.sql` | none | **Out of scope**: SQL data. |
| Odoo tests | `tests/` | none | The ORM/HTTP tests are not ported; their pure expectations feed our tests (see the Evidence comments). |

## Gaps

- Models, fields and storage: `res.company` Twilio credentials and number
  One2many, `res.config.settings` related fields, `sms.sms.record_company_id`
  and `sms_twilio_sid`, `sms.tracker.sms_twilio_sid`, the `sms.twilio.number`
  model and the wizard transient model.
- HTTP: the Twilio send POST, the IncomingPhoneNumbers GET, the status
  callback route and request objects, and the session/loop around them.
- ORM side effects: searches, writes, unlinks, creates, the SMS composer send
  and the mail notification updates. The pure plans they consume are ported,
  and the tracker/notification composition is in addon-sms.
- Views, assets, security, translations and neutralize data.

## Intentional differences

- Functions take plain values: companies, sms records, trackers and HTTP
  responses are reduced to the fields each decision reads. The Twilio helper
  splits the URL builder from the signature, so the company and uuid are the
  caller's.
- `planTwilioNumberImport` skips incoming entries without a phone number; the
  source would pass None to the country lookup.
- `planSmsCallResultHook` returns one update per tracker with the last sid;
  the source assigns to the tracker recordset union, which has the same final
  value.
- `resolveTwilioFailureType` normalizes a numeric ErrorCode to its string
  form; real form values are strings, and the Odoo tests pass ints that the
  HTTP form encoding turns into strings.
- The Python failure selection keeps the source's trailing quote in
  `Authentication Error"`; the JS message map does not have it, matching the
  two sources.
- The empty from-number display is left to the caller: Odoo prints `False`,
  a Python repr of an empty recordset.

## Verified versus unknown

**Verified** by `packages/addon-sms-twilio/tests/` (92 tests in 9 files):
`tools/sms_twilio.py` helpers and the signature vector (10),
`res.company` provider/API/SID/action (8), failure type selections and JS
messages (3), the Twilio API maps, request data and response plan (27), the
controller maps/validation/failure type/signature comparison (11), the
`sms.sms` split/company/batch/hook plans (11), the composer company plan (5),
the number display name (1), and the wizard reload/import/test notification
actions (16).

**Unknown**:

- The effective behavior of the stored related fields and their groups, since
  only the pure readers are ported.
- The controller's behavior around a null failure type: Odoo formats it into
  `sms_None` before the tracker plan, which addon-sms does not model as a
  nullable provider error; that composition is a gap of addon-sms, not of the
  raw mapping asserted here.
- Twilio's real response shapes beyond the fields the source reads.

## Evidence

- `odoo-old/addons/sms_twilio/{__manifest__.py,models/,tools/,controllers/,wizard/,static/src/core/notification_model.js,tests/}`
- `odoo-old/addons/sms/tools/sms_api.py:37-41` (base failure map)
- `odoo-old/addons/phone_validation/tools/phone_validation.py:93-110` (country code)
- `packages/addon-sms-twilio/tests/` (9 files)