# Mail activity core

## Scope

Odoo 20 `mail.activity` and `mail.activity.type` carry the activity core of
the Mail addon: state and deadline computes, summary/note/user/role defaults,
phone resolution, display name, and the activity-type delay helpers. The
rewrite's storage already exists (`MailActivity`, `MailActivityType` in
`packages/pkg-db/prisma/models/`), and [foundation storage](foundation-storage.md)
maps it; storage is not behavior. This slice adds the pure behavior in
`packages/addon-mail`: one root entry point, `packages/addon-mail/index.ts`,
with `lib/` private. Tests import only that root file. The addon tier order is
declared in `.dependency-cruiser.cjs`: `addon-mail` sits in tier 2 with
`addon-product`, `addon-analytic`, `addon-hr` and `addon-slides`, above
`addon-base`/`addon-uom` (tier 1) and below `addon-account`/`addon-stock`
(tier 3).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/mail/models/mail_activity.py` and
`mail_activity_type.py`). Line numbers are that checkout's.

"Ported" means the pure body is in `addon-mail` and unit-tested; it does not
mean the ORM wiring, access rules, notifications or DML around it are ported.

## Method mapping

### `mail.activity` (`mail_activity.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_valid_field_parameter` | `:36` | none | **Out of scope**: ORM field-parameter hook (`allow_sudo_search`). |
| `default_get` | `:40` | none | **Out of scope**: ORM defaults and the `ir.model` lookup. |
| `_default_activity_type` | `:47` | none | **Out of scope**: ORM default that reads `ir.model` and searches `mail.activity.type`. |
| `_default_activity_type_for_model` | `:55` | none | **Out of scope**: ORM search over activity types. |
| `_compute_date_done` | `171-176` | `computeDateDone` | **Ported**, verified for an active activity (no done date), an archived activity without a date (today's UTC date), and an archived activity that keeps its earliest archive date. |
| `_compute_res_name` | `179-184` | `computeResName` | **Ported**, verified for a missing model, a missing id, a resolved record display name and an unresolved one. The related record's `display_name` is an input. |
| `_compute_state` | `187-191` | `computeState` | **Ported**, verified for active overdue/today/planned activities, an archived activity (done whatever its deadline) and a missing deadline (no assignment). |
| `_compute_phone` | `194-204` | `computePhone` | **Ported** for the decision, together with `_get_phone_numbers_by_activity` (`206-229`) and `_get_phone_number_from_record` (`231-233`). Verified for a non-phonecall type, an unsaved activity, a missing document, the record phone, the first recipient partner fallback, no phone anywhere, and a cascade-deleted record. The record and partner lookups are inputs. |
| `_compute_state_from_date` | `236-248` | `computeStateFromDate` | **Ported**, verified for today, past and future deadlines, and for the timezone shifting today (23:30 UTC is December 11 in Tokyo but still December 10 in UTC and New York), with the no-timezone UTC fallback. |
| `_compute_can_write` | `251-254` | `computeCanWrite` | **Ported**, verified for a record inside and outside the writable subset and an empty subset. `_filtered_access('write')` is an input. |
| `_compute_date_deadline` | `257-262` | `computeDateDeadline` | **Ported**, verified for a type delay (including a negative count, which is truthy in Python), an unset deadline becoming today, and an existing deadline kept without a delay. |
| `_compute_note` | `265-267` | `computeNote` | **Ported**, verified for the type default winning, empty and unset defaults keeping the note, and both unset. |
| `_compute_summary` | `270-274` | `computeSummary` | **Ported**, verified for the type summary winning, the current summary kept, and the type name filling an empty summary. |
| `_compute_user_id` | `278-283` | `computeUserId` | **Ported**, verified for a type default user, a type default role assigning the empty default user, the current-user fallback, an assigned user kept, and a role-only activity keeping the user empty. |
| `_compute_role_id` | `286-289` | `computeRoleId` | **Ported**, verified for a type default role, a type default user assigning the empty default role, and the existing role kept without type defaults. |
| `_compute_res_access` | `291` | none | **Out of scope**: access-rights resolution over the related document. `computeCanWrite` takes its result as an input. |
| `_make_access_error_message` | `315` | none | **Out of scope**: access error construction. |
| `create`, `write`, `unlink` | `335`, `373`, `419` | none | **Out of scope**: DML, subscriptions and notifications. |
| `_search`, `_search_res_access` | `427`, `533` | none | **Out of scope**: search domains and access rules. |
| `_compute_display_name` | `597-600` | `computeDisplayName` | **Ported**, verified for a summary and for an empty summary falling back to the activity type display name. |
| `action_notify` | `606` | none | **Out of scope**: notification rendering and sending. |
| `action_done`, `action_done_redirect_to_other`, `action_feedback`, `action_done_schedule_next`, `action_feedback_schedule_next`, `_action_done` | `665`, `670`, `696`, `702`, `707`, `728` | none | **Out of scope**: workflow actions, message posting, attachments and archive. |
| `action_close_dialog`, `action_open_document`, `action_reschedule_today`, `action_reschedule_tomorrow`, `action_reschedule_nextweek`, `action_reschedule_customdate` | `808`, `812`, `845`, `848`, `851`, `854` | none | **Out of scope**: UI actions and DML. |
| `_store_activity_fields`, `get_activity_data`, `_classify_by_model`, `_gc_delete_old_overdue_activities`, `_get_activity_done_message_extra_values` | `858`, `872`, `1030`, `1055`, `1074` | none | **Out of scope**: discuss store serialization, aggregate reads, batch classification, autovacuum and message values. |

### `mail.activity.type` (`mail_activity_type.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_model_selection` | `20` | none | **Out of scope**: ORM search over `ir.model`. |
| `_check_activity_type_res_model` | `85` | none | **Out of scope**: constraint reading `mail.activity.plan.template`, another mail model. |
| `_onchange_res_model` | `90-92` | `computeResModelChange` | **Ported** for the model-change flag only, verified for a changed model, the same model, no initial model, and clearing the model. The mail-template filtering in the same onchange is out of scope (mail templates). |
| `_compute_initial_res_model` | `94-96` | `computeInitialResModel` | **Ported**, verified for a model and an unset one. |
| `_compute_delay_label` | `99-104` | `computeDelayLabel` | **Ported**, verified for days, weeks, months, a zero count and a translated unit label. The translated `_description_selection` label is an input. |
| `write` | `106` | none | **Out of scope**: ORM write and the master-type model protection. |
| `_unlink_except_todo` | `128` | none | **Out of scope**: delete guard. |
| `action_archive`, `unlink` | `140`, `145` | none | **Out of scope**: archive/unlink DML and activity reassignment. |
| `_get_date_deadline` | `153-160` | `getDateDeadline` | **Ported**, verified for days, weeks and months from today, a zero count, the previous-activity deadline base, `current_date` ignoring it, its fallback to today, end-of-month clamping (January 31 to February 28/29) and negative months. |
| `_get_model_info_by_xmlid` | `163` | none | **Out of scope**: static data used by the write, archive and unlink guards. |

Fields themselves are schema, not behavior: the selections and constraints
are already mapped in [modern schema](modern-schema-rewrite.md) and
[foundation storage](foundation-storage.md).

## Verified versus unknown

**Verified** by `packages/addon-mail/tests/` (62 tests across three files):
the listed pure cases for activity state (overdue, today and planned in a
timezone), done dates, document name, phone, write flag, deadline, note,
summary, user and role assignment, display name; and activity-type delay
labels, deadline arithmetic and model-change flags. Expected values are
transcribed from the Odoo source above; no differential run against a live
Odoo is included in this slice.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record recordsets, context and company-dependent values, active-record
filtering, translated field values (`name`, `summary`, `default_note` are
jsonb in the rewrite), access rules, mail-template filtering, notifications,
chatter and message posting, DML, UI actions and endpoints.

Evidence: `odoo-old/addons/mail/models/{mail_activity,mail_activity_type}.py`,
`odoo-old/odoo/fields.py`, the mail schema in `packages/pkg-db/prisma/` and the
tests under `packages/addon-mail/tests/`.

## Intentional differences

- Odoo's `False` is `null`, and ids are opaque numbers.
- `computeDateDone` returns `null` for an active activity where Odoo assigns
  `False`; `computeState` returns `null` where Odoo leaves the state
  unassigned (no deadline).
- `fields.Datetime.now()` assigned to the Date field `date_done` keeps the
  UTC date; the port takes `now` as an instant and reads its UTC date.
- `Date.context_today` in Odoo localizes the naive server-local
  `datetime.now()` as if it were UTC. The port treats `now` as a real instant
  and resolves the timezone with `Intl.DateTimeFormat`; an absent timezone is
  UTC.
- Related record display names, phone numbers, recipient partners and
  `_filtered_access` results are inputs, not ORM calls.
- `relativedelta(months=n)` clamps to the target month's last day, reproduced
  by `getDateDeadline`.