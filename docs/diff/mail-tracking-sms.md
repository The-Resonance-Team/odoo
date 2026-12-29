# Mail tracking SMS

## Scope

Odoo 20 `mail_tracking_sms` (SMS Message Tracking) tracks the SMS template
that generated a message. This slice adds the pure behavior in
`packages/addon-mail-tracking-sms`: one root entry point,
`packages/addon-mail-tracking-sms/index.ts`, with `lib/` private. Tests import
only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-mail-tracking-sms` sits in tier 5, above
`addon-mail` (tier 2) and `addon-sms` (tier 4), matching the
`mail_tracking_sms` manifest dependencies (`mail_tracking`, `sms`).

Out of scope: views, security, i18n, the sidecar storage (owned by `pkg-db`),
and ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mail_tracking_sms/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure decision is in `addon-mail-tracking-sms` and
unit-tested; it does not mean the ORM wiring or the SMS send is ported.

## Method mapping

### `mail.message` (`models/mail_message.py`)

| Odoo 20 field/method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `source_sms_template_id` (Many2one to `sms.template`) | `models/mail_message.py:7-11` | none | **Out of scope**: storage; `pkg-db` owns the `MailMessageMailTrackingSms` sidecar (`source_sms_template_id`). |

### `mail.thread` (`models/mail_thread.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_message_create_valid_field_names` | `models/mail_thread.py:7-10` | `getMessageCreateValidFieldNames` | **Ported, verified**: adds `source_sms_template_id` to the base set. The base set (mail, mail_tracking) is supplied by the caller. Evidence: `tests/mail-tracking-sms.test.ts`, 3 tests. |
| `_get_log_valid_parameters` | `models/mail_thread.py:12-15` | `getLogValidParameters` | **Ported, verified**: adds `source_sms_template_id` to the base set. Evidence: `tests/mail-tracking-sms.test.ts`, 1 test. |

### `sms.composer` (`wizard/sms_composer.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_action_send_sms_comment_prepare_values` | `wizard/sms_composer.py:7-10` | `prepareSmsCommentValues` | **Ported, verified**: extends the base composer values with `source_sms_template_id = template_id` (null when no template). The base values and the template id are supplied by the caller; the SMS send stays in the caller. Evidence: `tests/mail-tracking-sms.test.ts`, 3 tests. Odoo case: `test_mail_sms/tests/test_sms_composer.py::test_composer_comment_field_w_template` asserts the generated message carries `source_sms_template_id`. |
| `_prepare_mass_log_values` | `wizard/sms_composer.py:12-15` | `prepareMassLogValues` | **Ported, verified**: extends the mass-log values with `source_sms_template_id = template_id`. Evidence: `tests/mail-tracking-sms.test.ts`, 1 test. Odoo case: `test_mail_sms/tests/test_sms_composer.py::test_composer_mass_active_ids_w_template_and_log` asserts the logged message carries `source_sms_template_id`. |

## Verified versus unknown

**Verified** by `packages/addon-mail-tracking-sms/tests/` (9 tests in one file):
the field-name/log-parameter set extension (including non-mutation and
idempotency) and the comment/mass-log prepare-value extension (including
null template and non-mutation). Expected values are transcribed from the
Odoo source and the cited Odoo tests.

**Unknown**:

- The base sets (`_get_message_create_valid_field_names` and
  `_get_log_valid_parameters` of `mail`/`mail_tracking`) are not ported in
  this repo, so the caller must supply them; the port only adds this addon's
  field.
- The SMS send (`_message_sms`, `_message_log_batch`) and notification
  propagation are `addon-sms`'s gap.
- Access rights, views, translations and the storage sidecar.

## Intentional differences

- Odoo's `False` is `null`, and recordsets are plain readonly values keyed by
  `bigint` ids.
- The prepare-value helpers return new objects instead of mutating in place.
- The field-name helpers take the base set as an input instead of calling
  `super()`.

## Evidence

- `odoo-old/addons/mail_tracking_sms/models/mail_message.py`
- `odoo-old/addons/mail_tracking_sms/models/mail_thread.py`
- `odoo-old/addons/mail_tracking_sms/wizard/sms_composer.py`
- `odoo-old/addons/test_mail_sms/tests/test_sms_composer.py`
- The tests under `packages/addon-mail-tracking-sms/tests/`