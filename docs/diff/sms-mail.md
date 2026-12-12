# SMS mail integration

## Scope

Odoo 20 `sms` extends five mail models with SMS behavior: `mail.message`,
`mail.notification`, `mail.thread`, `mail.followers` and
`mail.scheduled.message`, plus a small `sms_content_to_rendered_html` helper
in `tools/sms_tools.py`. The rest of the addon is the `sms.sms`,
`sms.template`, `sms.tracker` and `sms.composer` models, wizards, views, data
and controllers.

This slice adds the pure behavior in `packages/addon-sms`: one root entry
point, `packages/addon-sms/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-sms` sits in tier 4, above `addon-mail` and `addon-phone-validation`
(tier 2) and `addon-iap-mail` (tier 3). The package declares all three as
workspace dependencies. Across the package, `addon-mail` is imported by
`sms-template.ts` and `sms-tracker.ts`, `addon-iap-mail` by `sms-send.ts`, and
`addon-phone-validation` by `ir-model.ts`, `sms-recipients.ts`, `mail-thread.ts`
and `formatSmsNumber`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/sms/` unless stated otherwise). Line numbers are that
checkout's.

"Ported" means the pure body is in `addon-sms` and unit-tested; it does not
mean the ORM wiring, SQL, DML or sending around it is ported. "No Odoo test"
means the addon ships no test for that behavior and the cases are derived from
the source.

## Method mapping

### `mail.message` (`models/mail_message.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `message_type` `selection_add('sms')` and its `ondelete` write | `12-14` | none | **Storage/data**: the selection value is schema; the `ondelete` lambda writes records (DML). |
| `has_sms_error` compute | `15-24` | `computeHasSmsError` | **Ported** for the decision: the searched notifications are the SMS ones of these messages with status `exception`, and a message is flagged when it appears in that set. Returns the flagged ids instead of writing the boolean. The notification search and the field write are the caller's. No Odoo test. |
| `_search_has_sms_error` | `26-32` | `searchHasSmsError` | **Ported**: `operator != 'in'` is `NotImplemented` (null), otherwise the any-notification domain with `exception` and `sms`. The unused operand is not part of the port. No Odoo test. |

### `mail.notification` (`models/mail_notification.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `notification_type` `selection_add('sms')`, `sms_id_int`, computed `sms_id`, `sms_tracker_ids`, `sms_number`, `failure_type` additions | `10-33` | none | **Storage only** for the fields and selections; the failure-type list is data. |
| `_compute_sms_id` | `35-45` | `computeSmsIdAssignment` | **Ported** for the decision: `sms_id` starts empty and is only set for SMS notifications whose `sms_id_int` points at an `sms.sms` row that still exists (`to_delete != True`; NULL matches). Returns one value per notification instead of writing the field; the search and write are the caller's. No Odoo test. |

### `mail.followers` (`models/mail_followers.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_recipient_data` SMS override | `10-29` | `computeSmsRecipientData` | **Ported** for the rewrite: for an SMS message with pids or records, a recipient partner is marked `notif = 'sms'` when it is one of the record's SMS partners. `records_pids` follows the three source branches (`_mail_get_partners()` when pids is None, pids for every record when pids is given, key 0 otherwise). The super() SQL and `_mail_get_partners` are the caller's; the caller passes the resolved partner ids. No SMS-specific Odoo test; base behavior is covered in `addons/test_mail/tests/test_mail_followers.py:720-899`. |

### `mail.thread` (`models/mail_thread.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `message_has_sms_error` compute | `16-40` | `computeMessageHasSmsError` | **Ported** for the final mapping: the SQL groups exception SMS notifications by message `res_id` for the current author and model, and each record is flagged when its origin id has a positive count. The SQL, the author/model filter and the field write are the caller's (ORM/DML). No Odoo test. |
| `_search_message_has_sms_error` | `42-45` | `searchMessageHasSmsError` | **Ported**: `operator != 'in'` is `NotImplemented` (null), otherwise `& [message_ids.has_sms_error = True] [message_ids.author_id = current partner]`. The current partner is supplied by the caller. No Odoo test. |
| `message_post` SMS body handling | `47-53` | `planSmsMessagePost`, `smsContentToRenderedHtml` | **Ported** for the branch: an `sms` message keeps the original body as `sms_content` and posts the rendered HTML; other types are unchanged. `html2plaintext`, sanitization, the post itself and the notification are the caller's. Evidence: `addons/sms/tests/test_sms_composer.py` `test_message_post_sms_vs_notification`. |
| `_message_sms_schedule_mass` | `55-77` | `planSmsScheduleMass` | **Ported** for the composer context and create values (mass mode, res model/ids, template id, body only without a template, `mass_force_send = False`, `mass_keep_log = True`, caller overrides). Creating and sending the composer is the caller's. Evidence: `addons/test_mail_sms/tests/test_sms_post.py` `test_message_schedule_sms*` (context shape derived from the source). |
| `_message_sms_with_template` | `79-94` | none | **Gap**: template/xmlid selection and rendering are `sms.template` + inline-template + ORM work. Odoo tests `test_message_sms_with_template*` exercise it end to end. |
| `_message_sms` recipient preparation | `96-136` | `planMessageSmsRecipients` | **Ported** as a wrapper over the canonical `resolveSmsRecipients` (`docs/diff/sms-core.md` owns the recipient mapping at `113-126`): it applies the number-field/empty-argument gate, then the same first-partner number, info-partner prepend, partnerless number and one-falsy-entry fallback. `_phone_get_recipients_info`, `message_post` and the subtype xmlid are the caller's. Evidence: `addons/test_mail_sms/tests/test_sms_post.py` `test_message_sms_on_*` and `test_message_sms_model_*`. |
| `_notify_thread` SMS override | `138-144` | none | **Gap**: the scheduled-date branch uses `mail.message.schedule`; scheduling is not ported. Odoo test `test_message_sms_schedule`. |
| `_notify_thread_by_sms` | `146-230` | `planSmsNotifications` | **Ported** for the plan: body choice (`sms_content or html2plaintext(body)`), partner recipients with forced or phone number formatted when possible, additional numbers formatted and deduplicated against partner numbers, falsy numbers as `sms_number_missing` errors, and the ready/exception notification values. `sms.sms` create/send, database ids, uuids, IAP failures and `html2plaintext` are the caller's; `trackSms` marks the tracker creation. Evidence: `addons/test_mail_sms/tests/test_sms_post.py` `test_message_sms_internals_*`, `test_message_sms_on_numbers*`, `test_message_sms_on_partner_ids*`. |
| `_get_notify_valid_parameters` | `232-236` | `getNotifyValidParameters` | **Ported**: the base set plus `put_in_queue`, `sms_numbers`, `sms_pid_to_number`, `sms_content`, `sms_type`. No Odoo test. |
| `notify_cancel_by_type` | `238-243` | `shouldCancelSmsNotifications` | **Ported** for the decision: an `sms` cancellation also runs the generic SMS cancellation. The generic cancel (DML) is the caller's. Evidence: `addons/test_mail_sms/tests/test_sms_management.py` `test_sms_notify_cancel`. |

### `mail.scheduled.message` (`models/mail_scheduled_message.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `send_method` selection | `8-16` | none | **Storage/data**: the selection and its default/required flags are schema. |
| `_post_message_send` | `18-28` | `planScheduledMessagePost` | **Ported** for the branch: an `sms` scheduled message sends the plaintext body with the note subtype when it is a note and no subtype otherwise; other methods keep the base behavior. The `sms.composer` call, the xmlid resolution and `html2plaintext` are the caller's. Evidence: `addons/sms/tests/test_sms_composer.py` `test_sms_composer_schedule_action`. |
| `open_edit_form` | `30-48` | `planScheduledMessageEditForm` | **Ported** for the action dict: an `sms` scheduled message opens the SMS composer with the scheduled message id, plaintext body and medium dialog; other methods keep the base action (null). The `_()` translation is the caller's. No Odoo test. |

### `sms_content_to_rendered_html` (`tools/sms_tools.py`)

| Odoo 20 function | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `sms_content_to_rendered_html` | `8-14` | `smsContentToRenderedHtml` | **Ported**: escape with markupsafe semantics, link every `TEXT_URL_REGEX` match with `create_link` (`odoo/tools/mail.py:515-519,613-614`), then turn every newline into `<br/>`. Evidence: `test_message_post_sms_vs_notification` cases, whose expected body is this HTML after `message_post` sanitization. |

## Out of scope

- Views, data, controllers, wizards and static assets of `sms` (the ticket
  excludes them).
- ORM/DML: searches, creates, writes, unlinks, sends, crons, bus
  notifications and access rules.
- The `sms.sms`, `sms.template`, `sms.tracker` and `sms.composer` models
  themselves; this slice only ports what they make the five mail models do.
- The other `sms` mail extensions: `iap_account.py`, `ir_actions_server.py`,
  `ir_model.py` and `res_company.py`.

## Unknown

- No runtime differential against Odoo was run. Expected values come from the
  pinned source and the cited Odoo tests.
- `html2plaintext` is not ported. `planSmsNotifications` and the scheduled
  message plans take the already converted text; how lxml-based conversion
  treats unusual HTML is not established here.
- `message_post` sanitization is not ported. The Odoo test bodies are asserted
  after sanitization (for example a quote becomes `"`); this package's tests
  assert the pre-sanitization escaped string (`&#34;`).
- `sms_content_to_rendered_html` replaces each regex match over the whole
  escaped text, so a URL repeated in the text is replaced again inside the link
  created for it. The port reproduces the source loop; no Odoo test covers it,
  so the exact nested output is not claimed as verified parity.
- Python's `\w` is Unicode-aware in `TEXT_URL_REGEX`; the port uses
  `\p{L}\p{N}_`. Only the tested inputs are verified.
- `mail.notification.sms_id_int` is an ORM integer id; the port treats ids as
  opaque `bigint` values like the other addon ports.
- Whether the phone formatting fails for a given number depends on
  `phonenumbers` and the record's country; the port takes the formatter as a
  callback (`formatSmsNumber` wraps `addon-phone-validation`).

## Intentional differences

- Functions take plain values and return plans; recordsets, maps and searches
  stay in the caller.
- Odoo `False` is `null` where the source distinguishes it from an empty
  list: `partnerIds: null` is Odoo `False` while `[]` is an empty list, and
  `smsNumbers: null` is Odoo `None`.
- `computeHasSmsError`, `computeSmsIdAssignment` and
  `computeMessageHasSmsError` return the computed values instead of writing
  fields.
- `planSmsNotifications` returns planned `sms.sms`/`mail.notification`
  values without the database-assigned ids and UUIDs; `trackSms` marks where
  the source creates the tracker command.
- `planScheduledMessageEditForm` returns null where the source calls
  `super().open_edit_form()`.
