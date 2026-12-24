# Mass mailing SMS

## Scope

Odoo 20 `mass_mailing_sms` extends mass mailing with SMS mailings, SMS
statistics and the SMS opt-out/short-link flow. This slice adds the pure
behavior in `packages/addon-mass-mailing-sms`: one root entry point,
`packages/addon-mass-mailing-sms/index.ts`, with `lib/` private. Tests import
only that root file.

The addon depends on `portal`, `mass_mailing` and `sms` in Odoo, but the
ported helpers here are self-contained value transforms and do not import other
rewrite addon packages. The package sits in tier 5 of
`.dependency-cruiser.cjs` alongside the other SMS bridge addons.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mass_mailing_sms/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-mass-mailing-sms` and
unit-tested where stated; it does not mean the ORM wiring, SQL, cron, bus, IAP,
controllers, wizards, views, assets or DML around it are ported.

## Method mapping

### `mailing.trace` (`models/mailing_trace.py`)

| Odoo 20 method / field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `CODE_SIZE` | `14` | `SMS_TRACE_CODE_SIZE` | **Ported, verified**: value 3. Verified by `tests/trace.test.ts`. |
| `trace_type` sms selection | `16-18` | `SMS_TRACE_TYPE` | **Ported, verified**: exports `'sms'`. Verified by `tests/trace.test.ts`. |
| `failure_type` sms selection additions | `29-53` | `SMS_FAILURE_TYPE_SELECTION`, `SmsFailureType` | **Ported, verified**: the 20 SMS failure codes/labels from the selection (including mass-mode and Twilio-specific codes) are exported in source order. Verified by `tests/trace.test.ts`. |
| `_get_random_code` | `74-78` | `randomSmsTraceCode` | **Ported, verified**: picks CODE_SIZE chars from ascii letters + digits using an injectable picker (default `Math.random`). Verified by `tests/trace.test.ts` with a deterministic picker. |
| `create` (sms code default) | `67-72` | `ensureSmsTraceCode` | **Ported, verified**: sets a random code only when trace type is sms and code is missing. Verified by `tests/trace.test.ts`. |
| `_compute_sms_id` / sms fields | `19-65` | none | **Gap**: ORM compute/search over `sms.sms`. |

### `mailing.mailing` (`models/mailing_mailing.py`)

| Odoo 20 method / field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `default_get` keep_archives for sms | `20-26` | `applySmsDefaultKeepArchives` | **Ported, verified**: forces `keepArchives=true` for sms mailing type. Verified by `tests/mailing.test.ts`. |
| `_compute_medium_id` | `72-81` | `computeMediumId` | **Ported, verified**: selects email/sms default medium when unset or when the opposite default is present. Verified by `tests/mailing.test.ts`. |
| `_compute_source_id` | `83-88` | `shouldSetDefaultSmsSource` | **Ported, verified**: sms mailings without a source use the mass SMS source. Verified by `tests/mailing.test.ts`. |
| `_compute_body_plaintext` | `94-98` | `computeBodyPlaintext` | **Ported, verified**: sms mailings use the sms template body. Verified by `tests/mailing.test.ts`. |
| `_compute_sms_has_iap_failure` | `100-114` | `computeSmsIapFailureFlags` | **Ported, verified**: derives insufficient-credit and unregistered-account flags from trace failure types. Verified by `tests/mailing.test.ts`. |
| `create` sms_subject -> subject | `120-127` | `normalizeSmsSubjectOnCreate` | **Ported, verified**: copies `smsSubject` into `subject` for sms mailings. Verified by `tests/mailing.test.ts`. |
| `action_retry_failed` / `action_retry_failed_sms` | `133-146` | none | **Gap**: ORM search/unlink/queue. |
| `action_test` | `148-159` | none | **Gap**: window action. |
| `_get_opt_out_list_sms` | `177-192` | none | **Gap**: delegates to mailing model hook; the mailing.list decision is ported separately. |
| `_get_seen_list_sms` | `194-246` | none | **Gap**: SQL/query over traces and target model. |
| `_send_sms_get_composer_values` | `248-265` | none | **Gap**: composer context values depend on ORM ids/records. |
| `action_send_sms` | `267-283` | none | **Gap**: ORM composer creation/send. |
| `_prepare_statistics_email_values` | `289-327` | `prepareSmsStatisticsEmailValues` | **Ported, verified**: builds the SMS 24H stats title and KPI columns from mailing counters. Verified by `tests/mailing.test.ts`. |
| `_get_pretty_mailing_type` | `334-337` | `getPrettyMailingType` | **Ported, verified**: returns `"SMS Text Message"` for sms. Verified by `tests/mailing.test.ts`. |
| `convert_links` / `_shorten_links_text` | `343-352` | none | **Gap**: link tracker/storage and template rendering. |
| `get_sms_link_replacements_placeholders` | `354-391` | `getSmsLinkReplacementsPlaceholders` | **Ported, verified**: computes link and unsubscribe placeholders from base URL, max ids/codes and trace code size, matching the Odoo test's expected shape (`r/xxx/s/xxxxx`, unsubscribe with `x` placeholders). Verified by `tests/mailing.test.ts`. |
| `_get_ab_testing_description_modifying_fields` | `397-399` | `AB_TESTING_SMS_DESCRIPTION_FIELDS` | **Ported, verified**: exposes the sms winner-selection field name. Verified by `tests/mailing.test.ts` (constant presence via module behavior) and export. |
| `_get_ab_testing_description_values` | `401-409` | none | **Gap**: depends on campaign/mailings records. |
| `_get_ab_testing_winner_selection` | `411-422` | none | **Gap**: depends on campaign field metadata/selection. |
| `_get_ab_testing_siblings_mailings` | `424-428` | `isSmsAbTestingSibling` | **Ported, verified**: sms sibling predicate (sms type + ab testing enabled). Verified by `tests/mailing.test.ts`. |
| `_get_default_ab_testing_campaign_values` | `430-443` | `getDefaultAbTestingCampaignValues` | **Ported, verified**: builds sms campaign values (winner selection, mailing ids, name from sms subject). Verified by `tests/mailing.test.ts`. |
| `mailing_type` / `sms_allow_unsubscribe` / ab testing selections | `30-61`, `57-61` | `SMS_MAILING_TYPE`, `AB_TESTING_SMS_WINNER_SELECTIONS`, `DEFAULT_AB_TESTING_SMS_WINNER_SELECTION`, `canBeMailingTemplate` | **Ported, verified**: sms type constant, AB testing selection/default, and the mail-template-only constraint. Verified by `tests/mailing.test.ts`. |

### `mailing.list` (`models/mailing_list.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `action_view_contacts_sms` | `26-29` | `contactsSmsContext` | **Ported, verified**: adds `search_default_filter_valid_sms_recipient=1` context key. Verified by `tests/list-contact.test.ts`. |
| `action_send_mailing_sms` | `31-46` | `sendMailingSmsContext` | **Ported, verified**: returns default contact list/model/type sms context values. Verified by `tests/list-contact.test.ts`. |
| `action_view_mailings` | `12-24` | none | **Gap**: window action/XML id resolution. |
| `_get_contact_statistics_fields` / joins / condition | `48-84`, `86-108` | `MAILING_LIST_SMS_SELECT_FIELDS` (partial) | **Gap**: SQL aggregates/joins/conditions are out of scope; only the exported sms select field names are ported. Verified by `tests/list-contact.test.ts`. |
| `_mailing_get_opt_out_list_sms` | `85-99` (end near 100) | `mailingGetOptOutListSms` | **Ported, verified**: an opted-out contact remains targetable when opted in on another list. Verified by `tests/list-contact.test.ts`. |

### `mailing.contact` (`models/mailing_contact.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_from_partners_get_match_unique_field_names` | `14-16` | `fromPartnersGetMatchUniqueFieldNames` | **Ported, verified**: appends `phone_sanitized`. Verified by `tests/list-contact.test.ts`. |
| `_from_partners_get_create_vals` | `18-22` | `fromPartnersGetCreateVals` | **Ported, verified**: copies partner phone into mobile. Verified by `tests/list-contact.test.ts`. |

### `sms.composer` (`wizard/sms_composer.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_unsubscribe_url` | `19-26` | `getUnsubscribeUrl` | **Ported, verified**: builds `/sms/<mailing_id>/<trace_code>` on a base URL. Verified by `tests/composer-sms.test.ts`. |
| `_get_unsubscribe_info` | `28-30` | `getUnsubscribeInfo` | **Ported, verified**: returns `STOP SMS: <url>`. Verified by `tests/composer-sms.test.ts`. |
| `_prepare_mass_sms_trace_values` | `31-59` | `prepareMassSmsTraceValues` | **Ported, verified**: builds trace values and appends the opt-out footer only for non-error/canceled outgoing SMS when unsubscribe is enabled. Verified by `tests/composer-sms.test.ts`. |
| `_get_optout_record_ids` / `_get_done_record_ids` / body/values/send hooks | `61-128` | none | **Gap**: ORM, recordsets, rendering, link tracking, DML. |

### `sms.sms` (`models/sms_sms.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_update_body_short_links` | `19-35` | `updateBodyShortLinks`, `TEXT_URL_REGEX` | **Ported, verified**: appends `/s/<sms_id>` to tracker links under the mailing base URL; leaves other URLs and non-mailing SMS unchanged. Verified by `tests/composer-sms.test.ts`. |

### `sms.tracker` (`models/sms_tracker.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `SMS_STATE_TO_TRACE_STATUS` | `10-18` | `SMS_STATE_TO_TRACE_STATUS`, `traceStatusFromSmsState` | **Ported, verified**: provider SMS state to mailing trace status map. Verified by `tests/sms-tracker.test.ts`. |
| `_update_sms_traces` | `33-63` | `planSmsTraceUpdate`, `TRACE_STATUSES_TO_IGNORE` | **Ported, verified**: selects traces to update, chooses write/set_bounced/set_failed action, and reports traces needing `sent_datetime`. Verified by `tests/sms-tracker.test.ts`. |
| `_update_sms_mailings` | `65-90` | `planMailingsMarkedDone` | **Ported, verified**: marks non-done mailings with no process trace as done and reports whether KPI mail is required. Verified by `tests/sms-tracker.test.ts`. |
| `_action_update_from_provider_error` / `_action_update_from_sms_state` | `23-31` | none | **Gap**: ORM/DML orchestration around the pure plans. |

### `utm.mixin` / `utm.campaign`

| Odoo 20 method / field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `SELF_REQUIRED_UTM_REF` sms additions | `utm_mixin.py:10-15` | `MASS_MAILING_SMS_UTM_REFS` | **Ported, verified**: exports the SMS medium/source ref map. Verified by `tests/utm.test.ts`. |
| `ab_testing_sms_winner_selection` field/default | `utm_campaign.py:21-24` | `AB_TESTING_SMS_WINNER_SELECTIONS`, `DEFAULT_AB_TESTING_SMS_WINNER_SELECTION` | **Ported, verified**: selection values and default. Verified by `tests/mailing.test.ts`. |
| campaign counts/actions/cron | `utm_campaign.py:26-88` | none | **Gap**: ORM aggregates, actions and cron. |

### Controllers / JS / wizards / data

| Odoo 20 area | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `controllers/main.py` blacklist/report routes | `controllers/main.py` | none | **Gap**: HTTP controllers, request/env, phone validation and rendering. |
| `wizard/mailing_sms_test.py` | `wizard/mailing_sms_test.py` | none | **Gap**: sends real SMS, creates traces/sms records. |
| `wizard/mailing_contact_to_list.py` | `wizard/mailing_contact_to_list.py` | none | **Gap**: translated UI message only. |
| `static/src/components/sms_widget/fields_sms_widget.js` | JS widget | none | **Gap**: Owl/browser service patch; the server-side placeholder contract is ported. |
| views/data/demo/security/report/assets | module data | none | **Out of scope**: UI/data. |

## Gaps

- ORM/DML and runtime wiring: searches, writes, creates, unlinks, cron triggers,
  queue processing, composer send, IAP provider calls, bus notifications and
  mail/message posting.
- SQL/reporting: mailing list contact statistics joins/aggregates, trace
  recipient/seen-list queries, and controller/portal flows.
- Link tracking storage and URL shortening side effects (`convert_links`,
  `_shorten_links_text`, tracker click model wiring).
- HTTP controllers and website templates for SMS blacklist/unsubscribe/report.
- Translations and UI strings beyond the English strings present in source.
- JS widget behavior (only the server placeholder values it consumes are ported).
- A/B testing campaign actions/cron and recordset selection details.

## Verified versus unknown

**Verified** by `packages/addon-mass-mailing-sms/tests/` (37 tests across 6
files): trace constants/code generation, sms failure selection values,
mailing default/compute/constraint/placeholder/ab-testing/statistics decisions,
mailing list opt-out/context decisions, contact partner mapping, composer
unsubscribe/trace-value planning, sms short-link body rewrite, tracker
state/trace/mailing-done plans, and UTM refs. The placeholder case is
transcribed from `test_mailing_internals.py::TestMassMailValues.test_mailing_get_sms_link_replacements_placeholders`.
No differential run against a live Odoo was performed.

**Unknown**: ORM field metadata, SQL semantics, access rules, translation
behavior, controller edge cases, IAP/provider runtime behavior, and exact
runtime interactions with `mass_mailing`/link tracker services outside the
ported pure decisions.
