# Event mail scheduling, tickets and slots

## Scope

Odoo 20's `event` addon holds the event models, their mail scheduling, tickets,
slots and the event configuration templates. This slice ports the pure
computes, scheduling decisions and checks of eight model files:

- `models/event_mail.py` (488 lines) and `models/event_mail_registration.py`,
  `models/event_mail_slot.py`: the automated mailing schedulers.
- `models/event_ticket.py`, `models/event_type_ticket.py`: tickets and their
  type template lines.
- `models/event_slot.py`: time slots.
- `models/event_type_mail.py`: mail template lines on event types.
- `models/mail_template.py`: the event extensions of mail templates.

The behavior lives in `packages/addon-event`, a tier 3 addon above
`addon-mail` (tier 2) in `.dependency-cruiser.cjs`. It has three public entry
points, `packages/addon-event/index.ts` (event core), `registration.ts`
(registrations and questions) and `mail.ts` (mail, tickets and slots), and its
`lib/` is private; tests import the entry point they exercise. The package
reuses the mail package's `Domain` and `DomainLeaf` types.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/event/`). Line numbers are that checkout's.
Odoo test references are `addons/event/tests/`: `test_event_mail_schedule.py`,
`test_event_internals.py`, `test_event_slot.py` and `test_mailing.py`.

"Ported" means the pure body is in `addon-event` and unit-tested; it does
not mean the ORM wiring, searches, writes, cron triggers, mail sending or
commits around it are ported.

The repo convention applies throughout: Odoo naive datetimes are `Date`
values whose UTC fields carry the wall clock, Odoo `False` is `null`, and a
calendar date is a `'YYYY-MM-DD'` string.

## Method mapping

### `event.mail` (`models/event_mail.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_INTERVALS` | `16-22` | `addInterval` (`lib/dates.ts`), used by `computeScheduledDate`, `computeMailRegistrationScheduledDate` and `computeMailSlotScheduledDate` | **Ported** for the five units: hours/days/weeks are exact spans, months clamp the day like dateutil (2021-01-31 + 1 month is 2021-02-28), now is a no-op. Evidence: `tests/scheduled-date.test.ts`, 25 table cases from `test_scheduled_date` (test_event_mail_schedule.py:848-900) plus the clamp case derived from dateutil. |
| `_compute_scheduled_date` | `72-85` | `computeScheduledDate` (`lib/event-mail-schedule.ts`) | **Ported** for the date selection, the second truncation and the signed interval. The cron `_trigger` (`:83-85`) is the caller's. Evidence: `tests/scheduled-date.test.ts` (`test_scheduled_date`). |
| `_compute_mail_state` | `88-103` | `computeMailState` | **Ported**: error, cancelled, running, sent or scheduled, in Odoo's order. Evidence: `tests/scheduled-date.test.ts`; `test_assert_initial_values` (:109-151) asserts running/scheduled, `test_scheduler_on_archived_cancelled_event` (:1044-1119) cancelled, the failure tests error_datetime. |
| `_compute_notification_type` | `106-108` | `computeNotificationType` (`lib/mail-scheduler.ts`) | **Ported**: always 'mail'. No Odoo test; derived from the source. |
| `execute` | `110-125` | `planExecute` (`lib/event-mail-schedule.ts`) | **Ported** for the dispatch per scheduler: after_sub runs attendee-based, multi-slot events slot-based, other event-based ones only when due, not done and not past a start-based event. The `error_datetime = False` write (`:124`) is the caller's. Evidence: `tests/scheduled-date.test.ts`, the `test_scheduled_date_execution` table (:902-944). |
| `_execute_event_based` | `127-172` | `buildEventBasedRegistrationDomain`, `planEventBasedExecution` | **Ported** for the registration domain, the empty-registrations done flag, the cron-limit reschedule and the batch chunking. Searches, writes, commits and cache invalidation are the caller's. Evidence: `tests/event-mail-execution.test.ts`; `test_event_mail_schedule` (:153-434) runs batches of 2 under a cron limit of 10. |
| `_execute_event_based_for_registrations` | `174-183` | none | **Out of scope**: dispatches to `_send_mail`, which is not ported. |
| `_execute_slot_based` | `185-206` | `planSlotBasedExecution` | **Ported** for the missing mail slots and the due/not-over filter. Creating mail slots and executing them are the caller's. Evidence: `tests/event-mail-execution.test.ts`; `test_event_mail_schedule_on_slot` (:614-724). |
| `_execute_attendee_based` | `208-280` | `buildNewAttendeeDomain`, `planAttendeeMailChunks` (`lib/event-mail-attendee.ts`) | **Partially ported**: the new attendee domain, the skip-domain composition (via `getSkipDomain`), the cron-limit slice, the reschedule trigger and the valid/invalid split. Searches, creates, unlinks, sends and commits are the caller's. Evidence: `tests/mail-count-done.test.ts`; `test_event_mail_schedule` (:153-434) for batches and limits. |
| `_create_missing_mail_registrations` | `282-291` | `computeMailRegistrationCreateChunks` | **Ported** for the create values and batching; the create is the caller's. Evidence: `tests/mail-count-done.test.ts`. |
| `_refresh_mail_count_done` | `293-322` | `computeMailCountDone` | **Ported** given the counts the searches return: the after_sub count only, the mail-slot count and done flag with the scheduler sum, the scheduler count and done flag, or zero. The searches and writes are the caller's. Evidence: `tests/mail-count-done.test.ts`; `test_event_mail_schedule_on_slot` (:614-724) for the 4-of-5 slot counts. |
| `_filter_template_ref` | `324-353` | `filterTemplateRef` (`lib/event-mail-send.ts`) | **Ported**: missing when the template is gone, invalid when its model is not mail.template, kept otherwise, with Odoo's warning texts. Logging is the caller's. Evidence: `tests/mail-send.test.ts`; `test_event_mail_schedule_fail_registration_template_removed` (:606-612). |
| `_send_mail` | `355-381` | `selectMailAuthor`, `computeComposerValues` | **Ported** for the author choice (organizer, company, user, root) and the composer values. Creating and sending the composer is the caller's. No direct Odoo test of the author selection (the email_from assertions in `test_mailing.py:55-107` run through the template expression); derived from the source. |
| `_template_model_by_notification_type` | `383-386` | `templateModelByNotificationType` | **Ported**: mail maps to mail.template. |
| `_prepare_event_mail_values` | `388-395` | `prepareEventMailValues` (`lib/mail-scheduler.ts`) | **Ported**: the four values with the reference as `'model,id'`. No Odoo test; derived from the source. |
| `_warn_error` | `397-455` | `planWarnError` (`lib/warn-error.ts`) | **Ported** for the one-hour gate, the scheduled date (now for after_sub), the body with markupsafe escaping, and the active recipient union. `message_post` and the error write are the caller's. Evidence: `tests/warn-error.test.ts`; `test_event_mail_schedule_fail_global_composer` (:436-499) asserts the exact body and recipients, `..._composer_message` (:501-542) the qweb branches, and both exercise the one-hour gate. |
| `run` | `457-461` | none | **Out of scope**: a backwards-compatible alias of `schedule_communications`. |
| `schedule_communications` | `463-488` | `computeScheduleCommunicationsDomain` | **Ported** for the search domain; the search, execution, error handling and commits are the caller's. Evidence: `tests/mail-send.test.ts`; `test_scheduler_on_archived_cancelled_event` (:1044-1119) and `test_scheduler_on_done_event` (:1121-1175) exercise it. |

### `event.mail.registration` (`models/event_mail_registration.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_scheduled_date` | `22-28` | `computeMailRegistrationScheduledDate` (`lib/event-mail-registration.ts`) | **Ported**: creation date to the second plus the unsigned interval, null without registration. Evidence: `tests/mail-registration.test.ts`; the scheduled dates of `test_event_mail_schedule` (:153-434). |
| `execute` | `30-33` | `buildExecuteDomain` | **Ported** for the domain (skip domain plus confirmed states); the filtered execution is the caller's. Evidence: `tests/mail-registration.test.ts`. |
| `_execute_on_registrations` | `35-47` | `planExecuteOnRegistrations` | **Ported** for the mail-only filter, the per-scheduler grouping and the sent markers. Sending and writing are the caller's. Evidence: `tests/mail-registration.test.ts`. |
| `_get_skip_domain` | `49-56` | `getSkipDomain` | **Ported**: unsent, dated, due. Evidence: `tests/mail-registration.test.ts`. |

### `event.mail.slot` (`models/event_mail_slot.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_scheduled_date` | `19-31` | `computeMailSlotScheduledDate` (`lib/event-mail-slot.ts`) | **Ported** for the start/end selection, the sign and the interval; the cron trigger (`:29-31`) is the caller's. Evidence: `tests/mail-slot.test.ts`; `test_event_mail_schedule_on_slot` (:614-724) asserts 2021-03-22 07:00 and 2021-03-23 07:00 for a one-day before_event scheduler. |

### `event.event.ticket` (`models/event_ticket.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `default_get` | `18-23` | `computeDefaultTicketName` (`lib/event-ticket.ts`) | **Ported** for the name default: 'Registration for <event>' when unset or generic. The rest of the defaults are the ORM's. Evidence: `tests/event-ticket-sale.test.ts` (derived; no Odoo test). |
| `_compute_is_expired` | `56-65` | `computeIsExpired` | **Ported**: the end sale date before now, both read in the event timezone; false without an end date. Evidence: `tests/event-ticket-sale.test.ts`; `test_event_ticket_fields` (test_event_internals.py:1062-1204). |
| `_compute_is_launched` | `67-77` | `computeIsLaunched` | **Ported**: true without a start date, else start <= now in the event timezone. Evidence: same. |
| `_compute_sale_available` | `79-82` | `computeSaleAvailable` | **Ported**: launched, not expired, not sold out. Evidence: same. |
| `_compute_seats` | `84-112` | `computeTicketSeats` (`lib/event-ticket.ts`) | **Ported** given the per-state counts of active registrations: open is reserved, done is used, availability only under a positive maximum, taken is their sum. The SQL GROUP BY is the caller's. Evidence: `tests/event-ticket-seats.test.ts`; `test_event_ticket_fields` archiving sequence. |
| `_compute_seats` helper | `84-112` | `computeSeatsFromCounts` | **Ported**: the per-state counts folded into seats_max/reserved/used/available, the arithmetic the compute above uses. |
| `_compute_seats_limited` | event_type_ticket.py | `computeTicketSeatsLimited` | **Ported**: a non-zero maximum limits the seats. The event-level `computeSeatsLimited` is a different method of `event.event` (`event-seats`). |
| `_compute_is_sold_out` | `114-120` | `computeIsSoldOut` | **Ported**: limited without availability, or the event is sold out. Evidence: `tests/event-ticket-seats.test.ts` (derived). |
| `_constrains_dates_coherency` | `122-127` | `checkTicketDatesCoherency` (`lib/event-ticket-checks.ts`) | **Ported** as a message (null when valid); the raise is the caller's. Evidence: `tests/event-ticket-checks.test.ts`; incoherent dates in `test_event_ticket_fields`. |
| `_constrains_limit_max_per_order` | `129-140` | `checkTicketLimitMaxPerOrder` | **Ported**: the three rules in order, first failure. Evidence: `tests/event-ticket-checks.test.ts` (derived). |
| `_constrains_entry_limit` | `142-146` | `checkTicketEntryLimit` | **Ported**: every negative entry limit named. Evidence: `tests/event-ticket-checks.test.ts`; the entry-limit data of `test_event_internals.py:913-977`. |
| `_compute_display_name` | `148-169` | `computeTicketDisplayName` | **Ported** for the suffix decision; the name, the multi-slot check and the sold-out or remaining text. `formatLang` is the caller's, with a plain integer default. Evidence: `tests/event-ticket-sale.test.ts` (derived). |
| `_get_current_limit_per_order` | `171-188` | `computeCurrentLimitPerOrder` | **Ported** for both branches: per ticket the limit bounded by availability, and the slot/event availability under the null key. Evidence: `tests/event-ticket-sale.test.ts`; the slot-ticket availabilities of `test_event_slot.py:234-...`. |
| `_get_ticket_multiline_description` | `190-194` | `computeTicketMultilineDescription` | **Ported**: the event display name. Derived from the source. |
| `_set_tz_context` | `196-198` | `ticketTimeZone` | **Ported**: the event timezone, UTC when unset. Used by the sale window computes. |
| `_unlink_except_if_registrations` | `200-205` | `checkTicketUnlink` | **Ported** as a message; the unlink is the caller's. Evidence: `tests/event-ticket-checks.test.ts` (derived). |

### `event.type.mail` (`models/event_type_mail.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_notification_type` | `32-35` | `computeNotificationType` | **Ported**: always 'mail'. Derived from the source. |
| `_prepare_event_mail_values` | `37-44` | `prepareEventMailValues` | **Ported**: the four values with the reference as `'model,id'`. Derived from the source; the event copy flow in `test_event_internals.py:177-252` is the ORM's. |

### `event.type.ticket` (`models/event_type_ticket.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_seats_limited` | `27-30` | `computeSeatsLimited` (`lib/event-type-ticket.ts`) | **Ported**: a non-zero maximum limits seats. Evidence: `tests/event-type-ticket.test.ts`; `test_event_ticket_fields` (`seats_limited` mirrors `seats_max`). |
| `_get_event_ticket_fields_whitelist` | `32-36` | `getEventTicketFieldsWhitelist` | **Ported**: sequence, name, description, seats_max. Evidence: `tests/event-type-ticket.test.ts`. |

### `event.slot` (`models/event_slot.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_hours` | `47-54` | `checkSlotHours` (`lib/event-slot-checks.ts`) | **Ported** as messages (null when valid); the raise is the caller's. Evidence: `tests/event-slot-checks.test.ts` (derived; no Odoo test). |
| `_check_time_range` | `55-70` | `checkSlotTimeRange` | **Ported** for the two bounds checks and the message; `format_date`/`format_time` are passed in. Evidence: `tests/event-slot-checks.test.ts` (derived). |
| `_compute_datetimes` | `72-80` | `computeSlotDatetimes` (`lib/event-slot.ts`) | **Ported**: the day with `float_to_time` hours read in the event timezone and stored as naive UTC. Evidence: `tests/event-slot.test.ts`; `test_event_mail_schedule_on_slot` (:655-665) asserts 08-18 Brussels becomes 07-17 UTC. |
| `_compute_display_name` | `82-104` | `computeSlotDisplayName` | **Ported** for the date/time range and the availability suffix decision; the formatted date and times are the caller's. Evidence: `tests/event-slot.test.ts` (derived). |
| `_compute_is_sold_out` | `106-109` | `computeSlotIsSoldOut` (`lib/event-slot-seats.ts`) | **Ported**: limited event without availability. Evidence: `tests/event-ticket-seats.test.ts`; `test_event_multi_slots_registrable` (test_event_internals.py:584-653). |
| `_compute_seats` | `111-139` | `computeSlotSeats` | **Ported** given the counts: the event maximum applies to each slot. The SQL is the caller's. Evidence: `tests/event-ticket-seats.test.ts`; `test_assert_initial_values` (test_event_slot.py:144-164) asserts availability 2 and reserved 3 for a slot with 3 registrations under 5 seats. |
| `_unlink_except_if_registrations` | `141-146` | `checkSlotUnlink` | **Ported** as a message; the unlink is the caller's. Evidence: `tests/event-slot-checks.test.ts` (derived). |

### `mail.template` extensions (`models/mail_template.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_search` | `10-21` | `filterTemplateOnEventDomain` (`lib/mail-template.ts`) | **Ported**: with the `filter_template_on_event` context the domain is ANDed with `model = event.registration`, returned as the condition followed by the domain. The search is the caller's. Evidence: `tests/mail-template.test.ts`; `test_event_mail_filter_template_on_event` (test_event_internals.py:499-512). |
| `unlink` | `23-28` | `planTemplateUnlinkCleanup` | **Ported** for the reference values, the two target models and the domain; the unlinks are the caller's. Evidence: `tests/mail-template.test.ts`; `test_event_mail_schedule_fail_registration_template_removed` (:606-612). |

## Out of scope

- Views, assets, the frontend, controllers and the portal, per the slice.
- ORM/DML: searches, creates, writes, unlinks, commits, cache invalidation and the cron `_trigger` calls.
- Mail sending: the composer creation and `_action_send_mail` (`event_mail.py:174-183`, `:355-381`), `message_post` in `_warn_error`.
- Translations: the port returns the English source messages; `get_translation` and the PO files are the caller's.
- Locale formatting: `formatLang` (seat counts), `format_date` and `format_time` (slot and event labels) are inputs or caller concerns.
- `ir.config_parameter` reads (`mail.batch_size`, `mail.render.cron.limit`): the plans take the resolved values.
- The `event` addon's other models (event.event, event.registration, event.type, questions, stages, tags) and its wizards.

## Unknown

- Runtime parity with Odoo: there is no differential run. Expected values come from the Odoo source and its unit tests, re-asserted by this package's tests.
- The DST behavior of `computeSlotDatetimes` at ambiguous or non-existent wall times: the port follows zoneinfo's fold=0 rule and is unit-tested for it, but it was not compared against a running Odoo.
- The exact escaping of the `_warn_error` body: the port applies markupsafe escaping, while the Odoo test asserts a body with literal quotes and `<br>` because the Html field sanitizes it on write. The sanitization step is not ported.
- The author chosen by `_send_mail` when the template has its own `email_from` expression: the composer may use the template expression rather than the selected author (visible in `test_mailing.py:55-107`). Which one reaches the outgoing mail is not established here.
- `formatLang` output for seat counts in other languages: not modeled; the caller passes the formatted string.
- The `main_registration_id` filtering and the context registration path of `_execute_attendee_based`: only the domain is ported, not the concurrent execution semantics.

## Intentional differences

- Odoo `False` is `null` (dates, emails, template ids), and an unset numeric count is 0.
- `filterTemplateRef` builds each warning from its own scheduler's template model; Odoo reuses the loop's last `tpl_model`, which can name another scheduler's model in the message.
- `computeMailCountDone` returns a null `mailDone` for the after_sub branch because Odoo leaves the field untouched there; every other branch returns the written value.
- `computeScheduleCommunicationsDomain` takes one `now`; Odoo uses `fields.Datetime.now()` for the scheduled date and `cr.now()` for the event end date, which can differ inside a transaction.
- `computeMailCountDone` models the slot branch with the scheduler's other mail-slot counts, because Odoo sums the mail slots after writing the current one.
- `checkTicketUnlink` and `checkSlotUnlink` return the message instead of raising, like the other checks.
- `planExecute` compares a null `scheduled_date` as 0 (due); Odoo's
  `False <= datetime` raises TypeError in Python 3. The
  `schedule_communications` domain filters `scheduled_date <= now`, so the
  null case is unreachable through it.
