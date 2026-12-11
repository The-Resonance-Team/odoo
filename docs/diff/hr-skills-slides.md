# HR skills e-learning bridge

## Scope

Odoo 20 `hr_skills_slides` ("Skills e-learning", depends on `hr_skills` and
`website_slides`) bridges employee resume lines and courses: it extends
`hr.employee`, `hr.employee.public`, `hr.resume.line`, `slide.channel` and
`slide.channel.partner`. The addon's `models/` folder (including
`__init__.py`) is 211 lines: `hr_employee.py` (39), `hr_employee_public.py`
(15), `hr_resume_line.py` (41), `slide_channel.py` (110) and `__init__.py`
(6).

The behavior lives in `packages/addon-hr-skills-slides` (entry point
`index.ts`, implementation private under `lib/`). The addon tier is declared
in `.dependency-cruiser.cjs`: tier 4, above `addon-hr-skills` and
`addon-slides` (tier 2) and as a peer of `addon-hr-maintenance`.
`package.json` declares the two bridge packages the slice uses; the pure
functions import `@odoo/addon-hr-skills` (`computeResumeLineColor` for the
`super()` call of `_compute_color`) and `@odoo/addon-hr` (`CalendarDate`).
`@odoo/addon-slides` is not declared: no entry point this slice needs (its
constraint validators serve the future slides write service).

The storage already exists: the `hr_skills_slides` sidecar of
`hr_resume_line` (`channel_id`) is in
`packages/pkg-db/prisma/models/hr_skills_slides/sidecars.prisma` and the
`slide_channel`/`slide_channel_partner` tables are in the `website_slides`
schema. Storage is not behavior.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr_skills_slides/` unless stated otherwise).
"Ported" means the pure body is in `addon-hr-skills-slides` and unit-tested
against plain values; it does not mean the ORM wiring, the searches, the
database, the translations or the views are ported. There is no differential
run against a running Odoo in this slice.

## Method mapping

### `hr.employee` (`hr_employee.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields `subscribed_courses`, `has_subscribed_courses`, `courses_completion_text` | `10-16` | none | **Out of scope**: related and computed storage, field groups. |
| `_compute_courses_completion_text` | `18-31` | `computeCoursesCompletionText` | **Ported**: an employee without user partner gets an empty text and flag; otherwise `"%(completed)s / %(total)s"` from the two related id lists and `total > 0`. The `_()` lookup (`depends_context('lang')`) is not ported. Evidence: no Odoo unit test asserts it; `tests/hr-employee.test.ts` derives the cases from the source. |
| `action_open_courses` | `33-39` | `computeOpenCoursesAction` | **Ported** as the URL action `ir.actions.act_url` to `/profile/user/<user_id>`, target `self`; a missing user renders 'False' like Python's `%s`. **Gap**: `ensure_one` and the ORM call. Evidence: no Odoo test. |

### `hr.employee.public` (`hr_employee_public.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| related `has_subscribed_courses`, `courses_completion_text` | `9-10` | none | **Out of scope**: ORM related fields. |
| `action_open_courses` | `12-15` | `computePublicOpenCoursesAction` | **Ported** for the decision: only the current user's employee opens the courses. `is_user` is an input (hr/models/hr_employee_public.py:160-163: the employee id equals `env.user.employee_id`). Evidence: no Odoo test. |

### `hr.resume.line` (`hr_resume_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields `channel_id`, `course_url`, `duration`, `course_type` | `10-19` | none | **Out of scope**: storage, the related URL and the `selection_add` (`ondelete` cascade). |
| `_compute_duration` | `21-24` | `computeResumeLineDuration` | **Ported**: the channel `total_time` (Float) is stored in an Integer field, whose `convert_to_cache` is `int(value or 0)` (odoo/orm/fields_numeric.py:35-39), truncating toward zero. Evidence: no Odoo test; cases derive from the source. |
| `_onchange_channel_id` | `26-29` | `computeResumeLineNameFromChannel` | **Ported**: an unnamed line takes the channel name. The onchange transport is out. |
| `_compute_channel_id` | `31-35` | `computeResumeLineChannelId` | **Ported** for the loop body: only a non-elearning line is assigned an empty channel; an elearning line is left untouched. **Unknown**: the ORM fallback for an unassigned stored compute (odoo/orm/fields.py:1943-1948) can still clear it when it is recomputed from scratch. |
| `_compute_color` | `37-41` | `computeResumeLineCourseColor` | **Ported**: the `hr_skills` compute runs first (`super()`, :38) and an elearning line is `#00a5b7`. The `hr_skills` base port is `computeResumeLineColor` in `addon-hr-skills`. |

### `slide.channel.partner` (`slide_channel.py:9-64`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_post_completion_update_hook` | `12-53` | `planCompletionResumeLines` | **Ported** as a plan: the completed filter, the partner → channel dict (last duplicate wins), one line per employee without an existing training line of the channel, and the create values (`name`, server `today`, plain description, line type, `course_type` elearning, channel). **Gaps**: the employee search, the `_read_group` (`channel_id:array_agg`), `env.ref`, `create`, `html2plaintext` (the plaintext is an input) and the `super()` result. Evidence: `test_add_resume_line_after_complete` :43-57 and `test_remove_resume_line_no_readd` :101-116 (its dedupe is the read_group branch; the no-hook-call path is ORM control flow). |
| `_send_completed_mail` | `55-64` | `computeCompletedCourseMessage` | **Ported** for the message body: `The employee has completed the course <link>`, with the channel name and URL escaped as `Markup.__mod__` does. **Gaps**: the `env.user.employee_ids` guard, the `message_post` and the `_()` lookup. **Unknown**: a user with employees only in another company passes the guard while `employee_id` is empty, which Odoo's `message_post` would raise on. |

### `slide.channel` (`slide_channel.py:67-110`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_action_add_members` | `70-86` | `planSubscribedCourseMessages` | **Ported** as a plan: only a `joined` member status messages; per channel the returned memberships grouped by channel (`res.grouped`, :72), deduplicated partner ids, intersected with the target partners in target order (`target_partners &`, :75-77), then the chatter selection. **Gaps**: `message_subscribe` and the `super()` call. Evidence: `test_no_duplicate_subscribe_message_on_reenroll` :59-99. |
| `_remove_membership` | `88-101` | `planLeftCourseMessages` | **Ported** as a plan: the browsed partners are messaged on every channel. **Gaps**: the `super()` unsubscribe/archive and `message_post`. Evidence: no Odoo test. |
| `_message_employee_chatter` | `103-110` | `selectPartnerChatterEmployeeIds` | **Ported**: per partner, the users with an employee in the partner's company (any employee without a partner company), then `employee_id` deduplicated in first occurrence order (odoo/orm/fields_relational.py:357-361); one entry per `message_post` call. **Gaps**: `sudo`, `message_post`. **Unknown**: a partner with several employees would crash Odoo's `message_post.ensure_one`, while the plan lists both. |

## Unknown

- No differential run against a live Odoo registry; every behavior above is
  verified against the source and plain-value unit tests only.
- ORM compute/store/depends wiring and recompute triggers, the onchange
  transport, `message_post`/`message_subscribe`, the searches,
  `_read_group`, `create`/`unlink`, sudo and access rules.
- The `_compute_channel_id` fallback for an unassigned stored compute.
- `html2plaintext` (the description plaintext is an input).
- Translation lookup: the English source strings are returned.
- The multi-company edges of `_send_completed_mail` and
  `_message_employee_chatter`.
- Markup escaping is reproduced from markupsafe's semantics and verified by
  the rewrite tests, not against a live Odoo.
- Views, data, security and the `hr_resume_line` sidecar writes.

## Intentional differences

- Odoo's `False` is `null` (many2one ids, chars, numbers); ids are `bigint`.
- The plans return values instead of performing DML; the chatter selection
  returns a flat employee id list instead of recordsets.
- Message bodies are plain strings carrying the escaped link markup; the
  `message_post` is the caller's.
- `planCompletionResumeLines` throws an `Error` when an employee has no
  completed-course partner (slide_channel.py:39); Odoo's dict lookup raises
  `KeyError`.

## Verified versus unknown

**Verified** by `packages/addon-hr-skills-slides/tests/` (43 tests across 4
files): the courses completion text and flag with and without a user partner;
the courses URL action and the public delegation; the duration truncation;
the channel onchange name; the channel clearing for non-elearning lines;
the elearning color over the `hr_skills` base; the completion resume-line plan
(create values, uncompleted update, non-completed memberships, existing-line
dedupe per employee, last-channel-wins, missing line type, inconsistent
search result); the completed-course message and its escaping; the chatter
employee selection (company match, no company, missing employee, within
partner dedupe); the subscribed-course plan (re-enroll, invited, per channel,
no recipient); the left-course plan; and the subscribed/left messages.

**Unknown**: everything listed under Unknown above.

## Evidence

- Odoo 20 at `67611077d3ee`:
  `addons/hr_skills_slides/models/hr_employee.py:10-39`,
  `hr_employee_public.py:9-15`, `hr_resume_line.py:10-41`,
  `slide_channel.py:9-110`;
  `addons/hr_skills_slides/tests/test_hr_skills_slides.py:43-116`;
  `addons/hr_skills/models/hr_resume_line.py:10-60`;
  `addons/website_slides/models/slide_channel.py:505-548,721-805,843-860`,
  `slide_channel_partner.py:13-30,107-180`, `res_partner.py:9-52`;
  `addons/hr/models/{hr_employee_public,res_users}.py`;
  `odoo/orm/models.py:336,4088-4168,5661-5729,6055-6080`,
  `odoo/orm/fields.py:1943-1948`, `odoo/orm/fields_relational.py:330-361`,
  `odoo/orm/fields_numeric.py:35-39`, `odoo/orm/fields_temporal.py:133-138`,
  `odoo/tools/translate.py:981-1018,1138-1142`; markupsafe.
- Rewrite tests: `packages/addon-hr-skills-slides/tests/`.
