# Mail read service

## Scope

`apps/api/src/mail-read` reads the mail aggregate of one record through
Prisma and normalizes it with the pure ports of `@odoo/addon-mail`: the
record's `mail.message` rows, its `mail.followers` rows (with their subtypes)
and its `mail.activity` rows (with their activity type). It is a read-only
internal service: no write, no route, no `AppModule` registration. Odoo
references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`.

A record is Odoo's polymorphic `(res_model, res_id)` pair. The read resolves
`res_model` through the `ModelMetadata` registry; everything else is read
from the mail tables, which carry no foreign key to the record. Integration
evidence: `apps/api/test/mail-read/` on a disposable PostgreSQL 19 with the
full migration replay.

## Reads

| Rewrite model | Fields read | Normalization |
| --- | --- | --- |
| `MailMessage` | Subject, inert body, date, message type, parent, RFC message id, author partner, guest, email-from, internal flag, subtype, attachment links, notifications | `computePreview`, `computeHasError`, `computeNeedaction` |
| `MailFollower` + `MailFollowerSubtype` | Partner, subtype links | `computeFollowerDisplayName`; subtype names resolved from translated JSONB |
| `MailActivity` + `MailActivityType` | Type, user, role, summary, note, deadline, done date, active, automated, stored document name, user timezone | `computeState`, `computeDateDone`, `computeSummary`, `computeDisplayName`, `computeDelayLabel` |
| `MailNotification` | Recipient partner, read flag, notification status (joined through the message) | Inputs of the message notification computes |

Messages are one bounded page (`limit` 1..200, default 50, `offset` >= 0) in
Odoo's `_order` (`id desc`), with the total count. Followers are ordered by id
(Odoo's default order). Activities are ordered by `date_deadline ASC, id ASC`
(Odoo's `_order`) and exclude archived rows by default, like `active_test`;
`includeArchivedActivities` reads them too.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `mail.message._compute_preview` | `mail_message.py:326-334` | `computePreview` | **Applied** to every message body. Test: `<p>Hello <b>world</b></p>` reads `Hello world`. |
| `mail.message._compute_has_error` | `mail_message.py:402-407` | `computeHasError` | **Applied** over the message's notifications. Test: an `exception` notification makes the message an error. |
| `mail.message._compute_needaction` | `mail_message.py:385-393` | `computeNeedaction` | **Applied** when the caller supplies the current partner; otherwise the result is null. Test: an unread `ready` notification is needaction, a read one is not. |
| `mail.followers._compute_display_name` | `mail_followers.py:44-49` | `computeFollowerDisplayName` | **Applied** with the follower's partner name. Test: follower of `Follower` reads `Follower`. |
| `mail.activity._compute_state` | `mail_activity.py:187-191` | `computeState` | **Applied** with the activity's stored `user_tz`; `active` NULL reads as true. Test: a January 5 deadline is `today` at 2026-01-04T16:00Z in Tokyo and `planned` in UTC; an archived activity is `done`. |
| `mail.activity._compute_state_from_date` | `mail_activity.py:236-248` | `computeStateFromDate` | **Applied** through `computeState`. The calendar-day conversion in a timezone is the port's. |
| `mail.activity._compute_date_done` | `mail_activity.py:171-176` | `computeDateDone` | **Applied**. An active activity reads null; an archived one keeps its stored date or gets today's UTC date. Test: the archived activity keeps `2026-01-02`. |
| `mail.activity._compute_summary` | `mail_activity.py:270-275` | `computeSummary` | **Applied**. Test: the type summary wins over the stored summary. |
| `mail.activity._compute_display_name` | `mail_activity.py:597-601` | `computeDisplayName` | **Applied** over the computed summary and the type name. |
| `mail.activity.type._compute_delay_label` | `mail_activity_type.py:99-104` | `computeDelayLabel` | **Applied** with the stored count and unit; the translated unit label is not read, so the English selection value is shown. Test: `2 days`. |
| `mail.activity._compute_res_name` | `mail_activity.py:179-184` | none | **Not applied**: the related record's `display_name` is not reachable through the polymorphic reference. The stored `res_name` is exposed. |
| `mail.activity._compute_phone` | `mail_activity.py:194-233` | none | **Not applied**: it needs the related record and its recipient partners. |
| `mail.activity._compute_can_write`, `_compute_res_access` | `mail_activity.py:251-255, 291` | none | **Not applied**: access rules are not modelled. |
| `mail.message._message_fetch`, `_search` | `mail_message.py:1012-1070, 443-483` | none | **Out of scope**: fetch/search SQL, as recorded in [mail message](mail-message.md). This read is a plain Prisma aggregate, not a port of the chatter fetch. |

## Intentional differences

- Result ids stay bigint; the notification port types ids as numbers, so they
  are converted at the call. Odoo ids are int4 and therefore exact doubles; a
  widened value above 2**53 is a documented gap.
- A NULL boolean reads as the Odoo default: `active` true, `is_internal`
  false, `is_read` false, `automated` false. The rewrite stores defaults as
  NULL and has no ORM default evaluation.
- Follower subtype links are ordered by subtype id; PostgreSQL `array_agg` in
  Odoo has no ORDER BY, so Odoo's order is not guaranteed.
- The follower display name is the partner `name`. Odoo reads
  `partner_id.sudo().display_name`, whose context-dependent composition and
  multi-company bypass are not ported.
- `not found` means the model is not registered in `ModelMetadata`. The mail
  tables store `res_id` as an unconstrained polymorphic value and the rewrite
  has no generic record registry, so whether a record id exists is the
  caller's fact; a missing id of a registered model reads as an empty
  aggregate.
- Company record rules, access rules and the public/portal user distinction
  are not modelled: the service reads by reference and the caller is trusted
  internal code.
- The activity `res_model_id` is ignored; rows are matched on the stored
  `res_model` string, which is the field Odoo's related compute stores.

## Verified versus unknown

**Verified** by `apps/api/test/mail-read/mail-read.integration.ts` (8 tests)
on PostgreSQL 19 with the full migration replay: a record with two messages,
one follower and two active activities (one archived) reads the message page in
id order with previews, subtype names, author, internal default and
notification flags; the follower displays its partner name and subtypes; the
activity state is today in Tokyo and planned in UTC, the type summary wins, the
delay label is `2 days`, and archived activities are hidden by default and
read as done on request; another model's message with the same `res_id` is
excluded; the `vi_VN` language resolves translated JSONB with the en_US
fallback; paging returns the total and the requested slice; a record without
mail reads empty collections; an unregistered model reads null; malformed
input fails with `invalid_request` before any query
(`mail-read.input.test.ts`, 2 tests).

**Unknown**: the unapplied computes above; per-record existence; access,
company and public-user rules; the exact Odoo chatter fetch payload; values
that depend on a live Odoo environment (context, translated selection labels,
partner display names). No differential run against a running Odoo is
included in this slice.
