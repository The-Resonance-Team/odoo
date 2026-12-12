# SMS misc: tracker, company, server action, ir.model and IAP account

## Scope

Odoo 20 `sms` is the SMS framework: it sends SMS through IAP, tracks their
delivery, adds an SMS option to server actions and exposes SMS-capable models
and templates. This slice ports the pure parts of five model files:

- `models/sms_tracker.py`: the state mapping and the notification/SMS update
  decisions.
- `models/res_company.py`: the company SMS API class selection.
- `models/ir_actions_server.py`: the SMS server-action name, model, template,
  warning and run decisions.
- `models/ir_model.py`: the `is_mail_thread_sms` compute and search.
- `models/iap_account.py`: the two wizard actions and the account-info
  extension.

The behavior lives in `packages/addon-sms`, with one root entry point,
`packages/addon-sms/index.ts`, and `lib/` private. Tests import only that
root file.

Storage already exists and is not behavior: `SmsSms`, `SmsTemplate` and
`SmsTracker` in `packages/pkg-db/prisma/models/sms/sms.prisma`, and the
`ActionServerSms`, `IapAccountSms`, `MailScheduledMessageSms` and
`MailNotificationSms` sidecars in `sms/sidecars.prisma`.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-sms` sits in tier 4, above `addon-mail` and
`addon-phone-validation` (tier 2) and `addon-iap-mail` (tier 3), matching
the Odoo manifest dependencies (`base`, `iap_mail`, `mail`,
`phone_validation`). The ported functions import `addon-mail` (the
`NotificationStatus` type) and `addon-phone-validation`
(`getNumberFields`); `addon-iap-mail` is imported by `sms-send.ts`
(`buildNoCreditNotification`).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sms/` unless stated otherwise). Line numbers are
that checkout's.

"Ported" means the pure decision is in `addon-sms` and unit-tested; it does
not mean the ORM wiring, mail delivery, HTTP, views, wizards or DML around it
are ported.

## Odoo test coverage

The shipped `addons/sms/tests` do not test these five files directly:

| Odoo test | What it exercises | Ledger use |
| --- | --- | --- |
| `test_sms_composer.py::test_message_post_sms_vs_notification` (:19-47) | A posted SMS creates a pending notification, checked by `common.py assertSMSNotification` (:224-314) | Indirect evidence for the `pending` state mapping |
| `test_sms_composer.py::test_sms_composer_schedule_action` (:106-145) | A delivered SMS ends as a sent notification | Indirect evidence for the `sent` state mapping |
| `test_sms_template.py::TestSmsTemplateAccessRights.setUpClass` (:17-28) | Creates SMS templates for non-transient mail-thread models | Indirect evidence for the mail-thread model set |
| `test_sms_template.py::test_sms_template_reset` (:119-137) | Resets a template body from its data file | Unrelated to this slice |

Everything else derives from the source and is marked so in the tests.

## Method mapping

### `sms.tracker` (`models/sms_tracker.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `SMS_STATE_TO_NOTIFICATION_STATUS` | `22-31` | `SMS_STATE_TO_NOTIFICATION_STATUS`, `smsStateToNotificationStatus` | **Ported**, verified for all six states. Odoo tests cover `pending` and `sent` indirectly (composer tests above); the other states derive from the source. |
| `sms_uuid`, `mail_notification_id`, unique constraint | `33-39` | none | **Out of scope**: storage (`SmsTracker`). |
| `_action_update_from_provider_error` | `41-56` | `planProviderErrorUpdate` | **Ported**: the `sms_<provider_error>` failure type, the unknown fallback with `failure_reason or provider_error`, the bounce check and `error_status or 'exception'`. The delivery error sets (`sms_sms.py:33-39`) are exported defaults. No Odoo test; derived from the source. |
| `_action_update_from_sms_state` | `58-61` | `planSmsStateUpdate` | **Ported**: the state mapping plus the SMS write and notification plans. No Odoo test for the composition; the two mapped states are the ones the composer tests hit. |
| `_update_sms_sms` | `63-75` | `planSmsWriteFromState` | **Ported** for the write values: only a `sent` update writes, with `state` and `failure_type`. The search on `state != sent`, the UUID mapping and the write are the caller's. |
| `_update_sms_notifications` | `77-99` | `getIgnoredNotificationStatuses`, `planNotificationUpdate` | **Ported**: the per-status ignore map, the filter (Odoo False is a null status), the write values and the `sms_skip_msg_notification` decision. The mail recordset filter, write and `_notify_message_notification_update` are the caller's. |

### `res.company` (`models/res_company.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_sms_api_class` | `9-11` | `getSmsApiProvider`, `DEFAULT_SMS_API_PROVIDER` | **Ported** as the provider decision: Odoo returns the `SmsApi` class (`tools/sms_api.py:58`, the IAP implementation); the rewrite names the provider `'iap'`. `ensure_one` and constructing the client are the caller's. No Odoo test. |

### `ir.actions.server` (`models/ir_actions_server.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `state` selection and `sms_template_id` | `11-20` | none | **Out of scope**: schema, compute wiring and views; `ActionServerSms` stores the template relation. |
| `_name_depends` | `22-23` | `smsNameDepends` | **Ported**: the base fields plus `sms_template_id`. |
| `_generate_action_name` | `25-29` | `generateSmsActionName` | **Ported**: `Send <template name>` for an SMS action with a template, null to defer to the base name otherwise (an empty template name is falsy, as in Odoo). Translation is not applied. |
| `_compute_available_model_ids` | `31-38` | `isSmsAvailableModel` | **Ported**: the mail-thread, non-transient predicate of the search domain. The search and assignment are the caller's. |
| `_compute_sms_template_id` | `40-47` | `shouldResetSmsTemplate` | **Ported**: reset when the state is not `sms` or the template model differs from the action model. |
| `_warning_depends` | `49-55` | `smsWarningDepends` | **Ported**: the base fields plus `model_id`, `state`, `sms_template_id`. |
| `_get_warning_messages` | `57-71` | `getSmsActionWarnings` | **Ported**: the transient/non-mail-thread warning and the template-model mismatch warning, in source order, with the English source strings. The base warnings are the caller's. |
| `_run_action_sms_multi` | `73-90` | `planSmsActionRun` | **Ported** for the decision and the composer context defaults. Creating `sms.composer` and calling `action_send_sms` are the caller's. |

### `ir.model` (`models/ir_model.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `is_mail_thread_sms` field | `10-14` | none | **Out of scope**: schema, storage and search attributes. |
| `_compute_is_mail_thread_sms` | `16-25` | `isMailThreadSms`, `smsPotentialFields` | **Ported**: a mail-thread model is SMS-capable when it has one of `_phone_get_number_fields() + _mail_get_partner_fields()` among its fields; the phone fields come from `addon-phone-validation`'s `getNumberFields`. No direct Odoo test; the template access test uses the mail-thread model set. |
| `_search_is_mail_thread_sms` | `27-40` | `planMailThreadSmsSearch` | **Ported**: only `in` is implemented (null means Odoo's `NotImplemented`); models absent from the environment are skipped; returns the `('id', 'in', ids)` domain. The value is ignored, as in the source. |

### `iap.account` (`models/iap_account.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sender_name` | `9` | none | **Storage only** (`IapAccountSms.senderName`); the readonly attribute and help text are schema/UI. |
| `action_open_registration_wizard` | `11-19` | `buildRegistrationWizardAction` | **Ported**: the `ir.actions.act_window` dictionary for `sms.account.phone` with `default_account_id`. Opening the window is the caller's. No Odoo test. |
| `action_open_sender_name_wizard` | `21-29` | `buildSenderNameWizardAction` | **Ported**: the same action for `sms.account.sender`. No Odoo test. |
| `_get_account_info` | `31-35` | `extendAccountInfo` | **Ported**: for the `sms` service, `sender_name` from the server information (`dict.get` → null when absent; an empty string is kept) is added to the base info. The base info is an input because it is computed by `addon-iap`. No Odoo test. |

## Out of scope

- Views, data, security, controllers, wizards and static assets of `sms`.
- ORM wiring, recordsets, searches, writes, mail notification delivery and
  `sms.composer` creation/execution.
- The SMS sending pipeline: `sms.sms` send/queue/GC, the IAP HTTP client
  (`tools/sms_api.py`) and the delivery-report controller.
- `sms.template`, `mail.thread`, `mail.message` and `mail.notification`
  behavior beyond the tracker's decision inputs.
- The actual provider classes and the `sms_twilio`-style override of
  `_get_sms_api_class`.

## Unknown

- Runtime parity with Odoo: no differential run. The Odoo tests do not cover
  these five files directly, so most expected values come from the source.
- Which notification statuses a real provider webhook can produce, and thus
  which transitions of the ignore map are reachable in practice: not
  established here.
- Whether translated action names and warning strings matter for clients:
  the port keeps the English source strings and does not call `_`.
- How other provider addons override the company SMS API selection: only the
  IAP default is ported.

## Intentional differences

- Odoo `False` is `null` (failure types, reasons, model ids, sender name).
- `_get_sms_api_class` returns a class in Odoo; the port returns the provider
  name `'iap'`.
- Notification updates are planned by index over plain status arrays instead
  of a mail recordset.
- The SMS delivery error sets, which live on `sms.sms`, are exported
  constants with `sms.sms` as their source.
- Record ids are `bigint` in the ORM-facing ports. The JSON-serialized values
  of `iap_account.ts` and `ir_actions_server.ts` (context entries, action
  model and template ids) stay `number`: bigint is not JSON-serializable and
  Odoo sends them as plain integers over RPC.
