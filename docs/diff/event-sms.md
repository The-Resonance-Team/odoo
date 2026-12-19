# Event SMS

## Scope

Odoo 20 `event_sms` (SMS on Events) extends the event mailing schedulers with
an SMS notification type and extends `sms.template` for the event reference
field. This slice adds the pure behavior in `packages/addon-event-sms`: one
root entry point, `packages/addon-event-sms/index.ts`, with `lib/` private.
Tests import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-event-sms` sits in tier 5, above `addon-event` (tier 3) and
`addon-sms` (tier 4), matching the `event_sms` manifest dependencies
(`event`, `sms`). The package declares workspace dependencies on
`@odoo/addon-event` (the shared template filter and unlink plan), `@odoo/addon-sms`
(the mass SMS composer plan) and `@odoo/addon-mail` (the shared `Domain`
type).

Out of scope: ORM writes, the mail and UTM wiring, the composer create and
send, data records, views, assets, security and i18n. `_message_sms_schedule_mass`
itself is ported in `addon-sms`; the composer record and `_action_send_sms`
are not.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/event_sms/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure decision is in `addon-event-sms` and unit-tested; it
does not mean the ORM wiring or the SMS send is ported.

## Method mapping

### `event.mail` (`models/event_mail.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `notification_type` selection_add | `7` | none | **Out of scope**: schema. |
| `template_ref` selection_add and ondelete | `8` | none | **Out of scope**: schema and reference cascade. |
| `_compute_notification_type` | `10-13` | `computeEventSmsNotificationType` (`lib/notification-type.ts`) | **Ported**: super assigns mail (`event/models/event_mail.py:105-108`), then a scheduler whose `template_ref._name` is `sms.template` becomes sms. Evidence: `tests/notification-type.test.ts`; `event_sms/tests/test_sms_schedule.py:43-56` creates SMS subscription and reminder schedulers. |
| `_execute_event_based_for_registrations` | `15-18` | `planEventBasedForRegistrations` (`lib/event-mail-sms.ts`) | **Ported** for the SMS dispatch: an SMS scheduler sends first, then super runs. The mail dispatch of super (`event/models/event_mail.py:174-183`) is already out of scope in `docs/diff/event.md`. The send itself is the caller's. Evidence: `tests/event-mail-sms.test.ts`. |
| `_send_sms` | `20-25` | `planEventMailSmsSend` | **Ported** to the composer plan: `_message_sms_schedule_mass(template=self.template_ref, mass_keep_log=True)` is `addon-sms`'s `planSmsScheduleMass` (`sms/models/mail_thread.py:55-77`); the composer create and `_action_send_sms` are the caller's. Evidence: `tests/event-mail-sms.test.ts`; `test_sms_schedule.py:61-106` sends the subscription confirmation and the reminder to three registrations. |
| `_template_model_by_notification_type` | `27-30` | `templateModelByNotificationType`, `EVENT_TEMPLATE_MODELS` | **Ported**: the super map (`event/models/event_mail.py:383-386`) gains sms -> sms.template. Evidence: `tests/notification-type.test.ts` (derived; no Odoo test). |

### `event.type.mail` (`models/event_type_mail.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `notification_type` and `template_ref` selection_add | `7-8` | none | **Out of scope**: schema. |
| `_compute_notification_type` | `10-13` | `computeEventSmsNotificationType` | **Ported**: the same extension of `event/models/event_type_mail.py:31-34`. Evidence: `tests/notification-type.test.ts` (derived; no direct Odoo test). |

### `event.mail.registration` (`models/event_mail_registration.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_execute_on_registrations` | `7-15` | `planExecuteOnRegistrationsSms` (`lib/event-mail-registration.ts`) | **Ported** for the SMS filter (`:8-10`), the per-scheduler grouping and send plan (`:11-12`), marking every SMS row sent (`:13`) and returning the remaining rows for super (`:15`). The `mail_sent` write and the super execution are the caller's; the mail branch is `addon-event`'s `planExecuteOnRegistrations` (`event/models/event_mail_registration.py:35-47`). Evidence: `tests/event-mail-registration.test.ts`; `test_sms_schedule.py:72-84` asserts three sent after_sub rows and `:99-106` sends the reminder. |

### `sms.template` (`models/sms_template.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_search` | `10-21` | `filterSmsTemplateOnEventDomain` (`lib/sms-template.ts`) | **Ported**: with the `filter_template_on_event` context the domain is ANDed with `model = event.registration`; without it the domain is unchanged. Reuses `addon-event`'s `filterTemplateOnEventDomain` (`event/models/mail_template.py:10-21`). Evidence: `tests/sms-template.test.ts` (derived). |
| `unlink` | `23-28` | `planSmsTemplateUnlinkCleanup` | **Ported** as the cleanup plan: the `'sms.template,<id>'` references and the `template_ref in ...` domain for `event.mail` and `event.type.mail`; the sudo searches and unlinks are the caller's. Reuses `addon-event`'s `planTemplateUnlinkCleanup` (`event/models/mail_template.py:23-28`). Evidence: `tests/sms-template.test.ts`; `test_sms_schedule.py:108-113` unlinks the subscription template and asserts its after_sub scheduler is gone. |

### Data, security and assets

| Odoo 20 file | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `data/sms_data.xml` | `1-20` | none | **Out of scope**: data records (the Event: Registration and Event: Reminder templates). |
| `security/ir.access.csv` | whole file | none | **Out of scope**: access rules. |
| `static/src/template_reference_field/` | whole folder | none | **Out of scope**: front-end assets. |

## Verified versus unknown

**Verified** by `packages/addon-event-sms/tests/` (16 tests across 4 files):
the notification type from an sms template, a mail template and no template;
the template model map; the mass composer context and create values with a
template and without one; the SMS dispatch of an SMS scheduler and none for a
mail scheduler; the per-scheduler SMS grouping, first-seen order, template and
registration lists; the marked SMS rows and the remaining mail rows; and the
event-filtered search domain plus the unlink cleanup references, targets and
domain. Expected values are transcribed from the Odoo source and the cited
Odoo tests. No differential run against a live Odoo is included.

**Unknown**:

- The ORM compute, store and `depends` wiring of the notification type, and
  the reference `selection_add`/`ondelete` behavior.
- The composer create and send (`_action_send_sms`), template rendering,
  recipients, notification and gateway delivery.
- The mail branch of the super calls: `event.mail._send_mail` is partially
  ported in `addon-event`, and the base `event.mail.registration._execute_on_registrations`
  is ported there too.
- Multi-record scheduler sets beyond the grouped loop, batch limits and cron
  execution.
- Data records, translations, views, assets and access rights.

## Intentional differences

- Odoo's `False` is `null`, and recordsets are plain readonly values. Ids
  follow the peer package they come from: `bigint` for the event mail rows like
  `addon-sms`, and `number` for the template refs reused from `addon-event`.
- Planning functions return the composer plan or the row split instead of
  creating and sending the SMS or writing `mail_sent`.
- The registration plan returns the remaining rows instead of executing
  super(); the caller feeds them to `addon-event`'s `planExecuteOnRegistrations`.
- The search filter and the unlink cleanup delegate to the identical
  `addon-event` helpers instead of duplicating them.

## Evidence

- `odoo-old/addons/event_sms/models/event_mail.py`,
  `event_mail_registration.py`, `event_type_mail.py`, `sms_template.py`
- `odoo-old/addons/event_sms/tests/test_sms_schedule.py`
- `odoo-old/addons/event/models/event_mail.py`,
  `event_mail_registration.py`, `event_type_mail.py`, `mail_template.py`
- `odoo-old/addons/sms/models/mail_thread.py`
- The tests under `packages/addon-event-sms/tests/`
