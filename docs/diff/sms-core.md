# SMS core

## Scope

Odoo 20 `sms` sends SMS through IAP, attaches SMS notifications to
`mail.thread` messages, and ships templates, trackers and a composer. This
slice adds the pure behavior in `packages/addon-sms`: one root entry point,
`packages/addon-sms/index.ts`, with `lib/` private. Tests import only that
root file. The package sits in tier 4 of `.dependency-cruiser.cjs` because it
uses `addon-mail` and `addon-phone-validation` (tier 2) and `addon-iap-mail`
(tier 3).

The port covers `addons/sms/models/sms_sms.py`, `addons/sms/models/sms_template.py`
and the recipient part of `_message_sms` in `addons/sms/models/mail_thread.py`,
plus the `mail.render.mixin` decisions an SMS template depends on. Recordsets,
searches, record locks, writes, IAP calls, the bus, the cron, views, data,
controllers and the wizards stay in the caller.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-sms` and unit-tested; it does not
mean the ORM wiring, SQL, indexes, access rules, mail logging, bus delivery or
DML around it are ported.

## Method mapping

### `sms.sms` (`models/sms_sms.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `IAP_TO_SMS_STATE_SUCCESS` | `23-31` | `IAP_TO_SMS_STATE_SUCCESS` | **Ported**: processing→process, success→pending, sent→pending, delivered→sent. Verified for the send and webhook states and for an absent failure state. |
| `BOUNCE_DELIVERY_ERRORS` | `33-35` | `BOUNCE_DELIVERY_ERRORS` | **Ported**, verified as the three bounce codes. |
| `DELIVERY_ERRORS` | `37-39` | `DELIVERY_ERRORS` | **Ported**: the two plain errors plus the bounce ones. Verified. |
| fields, selection, constraint | `41-83` | none | **Out of scope**: schema and storage (see the schema ledger). The `state` selection is exported as the `SmsState` type. |
| `create` | `85-88` | none | **Out of scope**: DML and cron trigger. |
| `_compute_sms_tracker_id` | `90-96` | `computeSmsTrackerIds` | **Ported** for the decision: every sms starts empty, a tracker with the same `sms_uuid` is assigned, and a duplicated tracker uuid keeps the last one as the dict comprehension does. The tracker search is the caller's input. Verified. |
| `action_set_canceled` / `action_set_error` / `action_set_outgoing` | `98-105` | `planSmsStateUpdate` | **Ported** for the write values and the tracker call arguments; verified for canceled (no failure type), error (given failure type) and outgoing (cleared). The write is the caller's. |
| `send` | `107-124` | none | **Out of scope**: record lock, domain filter and provider split. The batch split it calls is ported as `splitSmsBatch`. |
| `_split_by_api` | `126-127` | none | **Out of scope**: provider construction; the provider seam is the caller's. |
| `resend_failed` | `129-154` | `planResendFailed` | **Ported** for the resend selection (error and not `to_delete`) and the notification decision: success with the full selected total when some records no longer exist after the send, danger when none was resent, warning when there is nothing to resend. The state write and the send are the caller's, and `exists()` is a caller input. Verified for each branch. |
| `_process_queue` | `156-167` | `planSmsQueueProgress` | **Ported** for the progress report: nothing without records, the remaining search count only for a full batch, 0 otherwise. Search, lock, send and `_commit_progress` are the caller's. Verified. |
| `_get_send_batch_size` | `169-170` | `getSendBatchSize` | **Ported**: the config integer, 500 when falsy; a negative value is kept as Odoo keeps it. Verified. |
| `_get_sms_company` | `172-173` | `resolveSmsCompany` | **Ported**: the mail message's record company, otherwise the current company. Verified. |
| `_split_batch` | `175-177` | `splitSmsBatch` | **Ported** with `split_every` (`odoo/tools/misc.py:630-643`): consecutive slices, no batch for size 0, a range error for a negative size as `islice` raises. Verified, including 10 ids in 4 batches of size 3 from `test_sms_send_batch_size`. |
| `_send` | `179-191` | none | **Out of scope**: context/provider/company ORM. |
| `_send_with_api` message grouping | `195-199` | `buildSmsMessages` | **Ported**: group by body keeping first-seen order, numbers in record order, marketing when any record in a group is marketing and alert otherwise. Verified. The IAP call, base URL and delivery report URL are the caller's. |
| `_send_with_api` error branch | `202-210` | `planSmsSendFailure` | **Ported**: re-raise when asked, otherwise a server_error result per record. Verified. |
| `_send_with_api` result handling | `212-230` | `planSmsSendResults` | **Ported** for the decision: group results by (state, failure reason) like `odoo.tools.groupby`, map successes through `IAP_TO_SMS_STATE_SUCCESS` (tracker update first), map failures through `PROVIDER_TO_SMS_FAILURE_TYPE` with `unknown` as fallback, update the tracker from the error state for a known failure and from the provider error otherwise, and mark `to_delete` when asked even for errors. Verified for success, process, sent, known and unknown failures, failure-reason grouping, unknown uuid, repeated uuid order and the delete flag. The search, writes, message notification update and the sms_api class are the caller's. |
| `_update_sms_state_and_trackers` | `232-236` | `planSmsStateUpdate` | **Ported** as the write plus tracker call values. The tracker's notification status mapping (`sms_tracker.py:23-31`) is not ported. |
| `_handle_call_result_hook` | `238-246` | `collectNoCreditNotifications` | **Ported**: one no-credit notification per insufficient_credit result, for the sms service and with the English title "Not enough credits to send SMS". The params come from `addon-iap-mail`'s builder; the bus send and the credits URL are the caller's. Verified. |
| `_gc_old_sms` | `248-267` | `planSmsGc` | **Ported** for the selection: only records marked for deletion; `sent` ones directly; when the month limit is positive, non-outgoing records written at or before now minus the limit. A non-positive limit keeps unsent history. Verified for each condition, the inclusive deadline, the Odoo delete-all timeline (kept at 6 months, collected at 7), month-end clamping (including February 29) and the id order with the search limit. The search and unlink are the caller's. |

### `sms.template` (`models/sms_template.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_unrestricted_rendering` | `12` | `SMS_TEMPLATE_UNRESTRICTED_RENDERING`, `isSmsTemplateRenderingRestricted` | **Ported**: an SMS template is never restricted, whoever renders it. Verified against the generic restricted case. |
| `default_get` | `14-19` | `applySmsTemplateDefaultGet` | **Ported**: `model_id` is resolved from `model` only when `model_id` is among the requested fields and is empty; an unknown model resolves to null like the empty recordset id. Verified, including the requested-field guard that mail.template does not have. The `ir.model` lookup is the caller's map. |
| fields and the `model_id` domain | `21-31` | none | **Out of scope**: schema. The `is_mail_thread_sms` domain is not ported (`ir_model.py` is outside this slice). |
| `_compute_render_model` | `34-37` | `computeSmsTemplateRenderModel` | **Ported**: render_model is the template model, empty when there is none. Verified. |
| `unlink` | `43-45` | none | **Out of scope**: DML. |
| `action_create_sidebar_action` | `47-65` | none | **Out of scope**: window action creation. |
| `action_unlink_sidebar_action` | `67-71` | none | **Out of scope**: DML. |

### Rendering mixin decisions (`addons/mail/models/mail_render_mixin.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_is_restricted` | `292-298` | `isRenderingRestricted` | **Ported**: restricted unless the model renders unrestricted, the context carries the bypass sentinel, or the user is an admin or template editor. Verified for each condition. |
| `_has_unsafe_expression_template_inline_template` | `323-329` | `hasUnsafeSmsTemplateBody` | **Ported** through `addon-mail`'s `hasUnsafeInlineTemplateExpression` for the SMS template body only. Verified for allowed, disallowed, empty and missing-model expressions. Odoo loops over every template field; the port checks the body. |
| `_check_access_right_dynamic_template` | `331-337` | `checkSmsTemplateAccessRight` | **Ported** for the decision and the English message; the raise and translation are the caller's. Verified for superuser, editor group, safe template and the error case. |

### `_message_sms` recipient resolution (`models/mail_thread.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_message_sms` recipient part | `113-126` | `resolveSmsRecipients` | **Ported** on top of `addon-phone-validation`'s `RecipientInfo`: a sanitized number wins over the raw one, it is forced for the first partner, that partner is prepended, and without a partner the number is prepended to the SMS numbers or a void number is queued when none exists. Verified for each branch, the sanitized preference and map copying. Rendering, `message_post` and DML are the caller's. |
| `_notify_thread_by_sms` | `146-230` | none | **Out of scope** in this slice: sms and notification creation, phone formatting, sending and the queue. |
| `message_post` SMS body conversion | `47-53` | none | **Out of scope**: `sms_content_to_rendered_html` lives in `addons/sms/tools/sms_tools.py`, outside the models directory this slice ports. |

### Supporting provider map (`tools/sms_api.py`)

| Odoo 20 value | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `PROVIDER_TO_SMS_FAILURE_TYPE` | `37-41`, `56-65` | `planSmsSendResults` option | **Not ported as data**: the map belongs to the provider class; the caller passes it in, and the port applies the `unknown` fallback. Verified with a partial map. |

## Verified versus unknown

**Verified** by the six SMS-core test files of `packages/addon-sms/tests/`
(73 tests; the whole package has 199 across 18 files):
the IAP success and failure vocabulary, bounce and delivery error sets,
tracker assignment, the state-update plan, body grouping, the send failure
fallback, the result plan (success, process, sent, known and unknown failure,
failure-reason grouping, unknown uuid, repeated uuid order, delete flag),
no-credit notification params, batch size, batch splitting, queue progress,
company resolution, the resend notification branches, the GC selection,
deadline, clamping and limit, template default get, render model, rendering
restriction, unsafe body and access check, and recipient resolution. Expected
values are transcribed from the Odoo source and the named Odoo tests; no
differential run against a live Odoo is included.

**Unknown**: the real IAP response shapes and failure states beyond
`uuid`/`state`/`failure_reason`; the real `SmsApi.PROVIDER_TO_SMS_FAILURE_TYPE`
beyond the source file (caller input); ORM compute/store/depends wiring,
record locks, cron progress, bus delivery and mail notification updates;
the `sms.tracker` notification status mapping; the SQL search semantics of
the GC domain, including `write_date` timezone handling (the port compares
UTC `Date` values); `ir.config_parameter.get_int` parsing and defaults beyond
the values the caller passes; translated messages (the port keeps the English
source text); access rules, views, data, the composer and the wizards; the
`ir.model` `is_mail_thread_sms` domain; and the HTML conversion of an SMS
body into a notification body.

## Intentional differences

- Odoo's `False` is `null`, and Odoo's recordsets are plain readonly values
  keyed by `bigint` ids.
- Planning functions return the decision (a plan or a list of updates) instead
  of writing: the caller performs the tracker update, the write and the send.
- `planSmsSendResults` returns updates in result-group order and keeps the
  caller's record order inside a group; Odoo iterates a searched recordset.
- `planSmsGc` applies the source domain to already-read records and reproduces
  the `id asc` order and limit itself; Odoo lets the search do that.
- `resend_failed`'s message is interpolated in English, assuming the `en_US`
  source translation, as `get_text_alias` returns the source there.
- `planResendFailed` takes `exists()` as a count instead of querying it.
- The provider failure map is an argument instead of a class attribute.
- `hasUnsafeSmsTemplateBody` checks the body field only; Odoo checks every
  field of the template.

## Evidence

`odoo-old/addons/sms/models/sms_sms.py`,
`odoo-old/addons/sms/models/sms_template.py`,
`odoo-old/addons/sms/models/mail_thread.py`,
`odoo-old/addons/sms/tools/sms_api.py`,
`odoo-old/addons/mail/models/mail_render_mixin.py`,
`odoo-old/addons/phone_validation/models/models.py`,
`odoo-old/addons/sms/tests/test_sms_composer.py`,
`odoo-old/addons/sms/tests/test_sms_template.py`,
`odoo-old/addons/sms/tests/test_sms_template.xml`,
`odoo-old/addons/test_mail_sms/tests/test_sms_sms.py`,
`odoo-old/addons/test_mail_sms/tests/test_sms_management.py` and
`odoo-old/addons/test_mail_sms/tests/test_sms_performance.py`.
