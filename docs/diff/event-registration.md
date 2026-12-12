# Event registration, questions and answers

## Scope

Odoo 20 `event` owns event registrations (`event.registration`), the
questions asked when registering (`event.question`, `event.question.answer`)
and the attendee answers (`event.registration.answer`). This slice adds the
pure behavior in `packages/addon-event`, which has three public entry
points with `lib/` private: `packages/addon-event/index.ts` for the event
core, `registration.ts` for registrations and questions, and `mail.ts` for
mail, tickets and slots. Tests import the entry point they exercise.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-event` sits in tier 3, above `addon-mail` (tier 2), matching the
`event` manifest dependency on `mail`. The package declares
`@odoo/addon-mail` as a workspace dependency; it reuses the `Domain` type
from that entry point for the event end date search domain.

Out of scope: views, assets, the frontend, controllers, the portal, data
files and ORM/DML. Mail rendering and sending remain in `addon-mail` and the
ORM.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; line numbers are that checkout's, under
`addons/event/` unless stated otherwise.

"Ported" means the pure body is in `addon-event` and unit-tested; it does
not mean the ORM wiring, the record writes or the user error raising is
ported.

## Method mapping

### `event.registration` (`event_registration.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `state` selection | `71-81` | `RegistrationState` | **Ported** as a type: the four values. |
| `_check_seats_availability` | `102-113` | `planSeatAvailabilityChecks` | **Ported** for the selection and grouping: only active open/done registrations are checked, and each event gets one `(slot, ticket, 0)` row per distinct pair. `event._verify_seats_availability` is the caller's. Odoo case: `test_event_internals.py` `test_event_seats`. |
| `_compute_name`, `_compute_email`, `_compute_phone`, `_compute_company_name` | `127-163` | `computeRegistrationPartnerValues` | **Ported**: each empty field takes the contact value (`company_name` takes `parent_name`); filled fields are kept. Odoo cases: `test_registration_partner_sync`, `test_registration_partner_sync_company`. |
| `_compute_date_closed` | `164-172` | `computeDateClosed` | **Ported**: an unset close date becomes now when done, stays null otherwise; an existing date is kept. Odoo case: `test_registration_attended_log`. |
| `_compute_event_begin_date` | `181-185` | `computeEventBeginDate` | **Ported**: slot start, else event start. |
| `_compute_event_end_date` | `186-190` | `computeEventEndDate` | **Ported**: slot end, else event end. |
| `_compute_remaining_entries` | `191-203` | `computeRemainingEntries` | **Ported**: a main registration in a non-done state with a ticket entry limit above one keeps `limit - done sub-registrations`, floored at zero; everything else is zero. Odoo case: `test_registration_remaining_entries`. |
| `_search_event_end_date` | `204-210` | `buildEventEndDateDomain` | **Ported**: the `Domain.OR` prefix domain over the slot end and the event end. |
| `_check_event_slot` | `211-217` | `checkEventSlot` | **Ported**: returns the first source message ("Invalid event / slot choice" before "Slot choice is mandatory on multi-slots events."). |
| `_check_event_ticket` | `218-222` | `checkEventTicket` | **Ported**: a ticket from another event is invalid. |
| `_synchronize_partner_values` | `223-232` | `synchronizePartnerValues` | **Ported**: the requested contact fields that are truthy; empty without a partner or contact. |
| `_onchange_event` | `233-239` | `planEventOnchange` | **Ported**: a slot or ticket from another event is cleared. |
| `register_attendee` | `246-272` | `computeAttendeeScan` | **Ported** for the status decision and whether `action_attend_event` runs; the barcode search and summary stay in the caller. The order matters: a done registration on a finished event reports `not_ongoing_event`. No Odoo case in `addons/event/tests`. |
| `_compute_display_name` | `309-317` | `computeRegistrationDisplayName` | **Ported**: name, else `#id`, else "New" (English; Odoo translates). |
| `action_attend_event` | `327-346` | `planAttendEvent` | **Ported** for the decision: more than one remaining entry copies a done sub-registration, otherwise the registration is marked done. The copy, message log and `_get_html_link` are the caller's. Odoo case: `test_registration_remaining_entries`. |
| `action_cancel_last_sub_registration` | `354-373` | `planCancelLastSubRegistration` | **Ported**: the sub-registration error message (with the Python id list) and the highest-id done sub-registration to cancel per main registration. The browse and cancel are the caller's. Odoo case: `test_registration_remaining_entries`. |
| `_mail_template_default_values` | `441-448` | `computeRegistrationMailTemplateDefaults` | **Ported**: the inline expressions and `use_default_to`. |
| `_message_compute_subject` | `449-461` | `computeRegistrationMessageSubject` | **Ported**: the named and anonymous subjects (English; Odoo translates). |
| `_get_registration_summary` | `497-522` | `computeIsDateClosedToday` | **Ported** for the date comparison at `500-505` only. The rest builds display names and formats dates through the ORM and locale, and stays in the caller. |
| `_get_random_barcode` | `21-33` | -- | **Out of scope**: randomness, not a pure decision. |
| `default_get` | `114-126` | -- | **Out of scope**: `utm.mixin` defaults through the ORM. |
| `_compute_date_range` | `173-180` | -- | **Out of scope**: `format_date` locale output and event display helpers. |
| `_onchange_phone_validation` | `240-245` | -- | **Out of scope**: phone formatting is `addon-phone-validation` / the ORM. |
| `create`, `write` | `273-308` | -- | **Out of scope**: phone formatting, mail scheduler updates and message logging are DML. |
| `action_set_draft`, `action_confirm`, `action_confirm_and_reset`, `action_set_done`, `action_cancel` | `318-353` | -- | **Out of scope**: state writes only. |
| `action_send_badge_email` | `374-397` | -- | **Out of scope**: xml action lookup and the compose wizard. |
| `_update_mail_schedulers` | `398-440` | -- | **Out of scope**: ORM searches, scheduler execution and mail sends. |
| `_message_add_default_recipients` | `462-473` | -- | **Not ported**: needs `mail.tools.email_normalize` and `formataddr`, which `addon-mail` does not expose. |
| `_message_post_after_hook` | `474-496` | -- | **Not ported**: partner matching over message partners, then search and write; the email normalization is mail tooling. |

### `event.question` (`event_question.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `question_type` selection | `14-21` | `QuestionType` | **Ported** as a type: the six values. |
| `_check_default_question_is_reusable` | `36-39` | `checkDefaultQuestionReusable` | **Ported** with SQL three-valued logic: only a default question with a non-true reusable value violates the CHECK. |
| `_compute_event_count` | `41-50` | `computeQuestionEventCounts` | **Ported**: events per question, zero when none. Odoo case: `test_event_question_defaults`. |
| `_compute_is_reusable` | `51-54` | `computeQuestionIsReusable` | **Ported**: default questions become reusable, others keep their value. Odoo case: `test_event_configuration_question_from_type`. |
| `write` (question type check) | `55-66` | `checkQuestionTypeChange` | **Ported**: returns the UserError message when a question whose type changes has answers; the count is the caller's search. Odoo case: `test_event_configuration_questions_from_type` (creates an answer). |
| `_unlink_except_answered_question` | `67-71` | `checkAnsweredQuestionUnlink` | **Ported**: the message when answers exist. |
| `_unlink_except_default_question` | `72-76` | `checkDefaultQuestionUnlink` | **Ported**: the message when an id is a default question. |
| `action_view_question_answers` | `77-97` | `computeQuestionAnswersAction` | **Ported** for the action overrides: context, domain and the graph/pivot/list views for a selection question, list only for a text question. The xml action lookup is the caller's. |
| `action_event_view` | `98-102` | `computeQuestionEventAction` | **Ported**: the event action scoped to the question. |

### `event.registration.answer` (`event_registration_answer.py`) and `event.question.answer` (`event_question_answer.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_value_check` | `event_registration_answer.py:23-26` | `checkRegistrationAnswerValue` | **Ported**: the SQL CHECK requires a suggested answer or a non-empty text; returns its message. |
| `_compute_display_name` | `event_registration_answer.py:29-32` | `computeRegistrationAnswerDisplayName` | **Ported**: the suggested answer name for a selection question, else the text answer. Odoo case: `test_event_configuration_questions_from_type` (creates a text answer). |
| `_unlink_except_selected_answer` | `event_question_answer.py:18-21` | `checkSelectedQuestionAnswerUnlink` | **Ported**: the message when attendees selected the answer. |

## Out of scope

- Views, assets, the frontend, controllers, the portal, wizards, reports,
  data files, i18n and access rights.
- `event.event`, `event.slot`, `event.ticket`, `event.mail`,
  `event.mail.registration`, `event.type`, `event.tag`, `event.stage`,
  `event.mail.slot`, `event.type.ticket`, `res.partner` and
  `res.config.settings` in the same addon: seat arithmetic on the event, mail
  scheduling and the event setup flows are other slices.
- `event_sale`, `website_event`, `pos_event` and the other event bridges.
- Mail rendering, sending, attachments and the bus: those are `addon-mail`
  and the ORM.

## Verified versus unknown

**Verified** by `packages/addon-event/tests/` (69 tests across 9 files):
partner synchronization and its default field set; close date; begin/end
fallbacks; the end date search domain; seat check selection and grouping;
remaining entries including the zero floor; slot, ticket and onchange
checks; attendee scan statuses; display name; attend event and cancel last
sub-registration plans; mail template defaults and subject; is-date-closed-
today across timezones; question event counts, reusable values, default
reusable check, type-change and unlink checks, and both window actions; and
answer value, display name and selected-answer checks. Expected values are
transcribed from the Odoo source and the cited Odoo tests. No differential
run against a live Odoo is included in this slice.

**Unknown**:

- Translated user-facing messages: the port returns English only.
- `_verify_seats_availability` on `event.event`: the seat arithmetic that
  consumes the grouped rows is another slice; only the row selection is
  verified here.
- `_read_group` ordering: SQL does not order the groups, so the port keeps
  the input order instead.
- The mail tooling (`email_normalize`, `formataddr`) and the rendered mail
  of the registration templates.
- Access rights, record rules, translations and the web client behavior.
- The server timezone: Odoo's `date_closed.astimezone(event_tz)` runs on a
  naive datetime, so it assumes the server local timezone, while the port
  treats `dateClosed` as a UTC instant. The server timezone is an input;
  only a UTC server matches the port.

## Intentional differences

- Odoo's `False` is `null`; record ids are `bigint`.
- Constraint and ondelete methods raise; the port returns the message (or
  null) and the caller raises.
- `planSeatAvailabilityChecks` keeps the first-occurrence order of the
  input; Odoo's read_group order is unspecified.
- `computeQuestionEventCounts` counts an event once per question even if the
  m2m list repeats the id.
- `planCancelLastSubRegistration` returns the cancelled ids in main
  registration order.
- `computeIsDateClosedToday` treats a missing event timezone as UTC; Odoo
  builds `ZoneInfo(date_tz)` and would fail.
- The Python id list in the sub-registration error is rendered as
  `[1, 2]`, matching Python's list repr for integers.

## Evidence

- `odoo-old/addons/event/models/event_registration.py`,
  `event_registration_answer.py`, `event_question.py`,
  `event_question_answer.py`
- `odoo-old/addons/event/tests/test_event_internals.py`
- `odoo-old/odoo/orm/domains.py` (`Domain.OR` serialization)
- The tests under `packages/addon-event/tests/`
