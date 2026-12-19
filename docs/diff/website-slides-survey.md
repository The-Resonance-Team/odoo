# Website slides survey (course certifications)

## Scope

Odoo 20 `website_slides_survey` ("Course Certifications", `auto_install`,
depends on `website_slides` and `survey`) turns a course slide into a
certification backed by a survey. It extends `slide.slide.partner`,
`slide.slide`, `slide.channel.partner`, `slide.channel`, `survey.user_input`
and `survey.survey` (`models/` is 4 files, 325 lines at the pin).

The behavior lives in `packages/addon-website-slides-survey` (entry point
`index.ts`, implementation private under `lib/`). The addon tier is declared
in `.dependency-cruiser.cjs`: tier 4, above `addon-survey` (tier 3) whose
`hasAttemptsLeft` the failed-attempt plan uses. `@odoo/addon-slides` is not
declared: this slice needs none of its entry points, and the two CHECK
constraints of `slide_slide.py` are already ported there
(`packages/addon-slides/lib/constraints.ts`).

The storage already exists: the `website_slides_survey` sidecars of
`survey_user_input`, `slide_channel`, `slide_channel_partner`,
`slide_slide` and `slide_slide_partner` are in
`packages/pkg-db/prisma/models/website_slides_survey/sidecars.prisma`.
Storage is not behavior.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_slides_survey/` unless stated otherwise).
Line numbers are that checkout's. Odoo tests are
`addons/website_slides_survey/tests/`: `test_course_certification_failure.py`,
`test_course_certification_stats.py` and `test_course_certification_unlink.py`.

"Ported" means the pure body is in `addon-website-slides-survey` and
unit-tested against plain values; it does not mean the ORM wiring, the
searches, the writes, the mail, the actions or the database around it are
ported. There is no differential run against a running Odoo in this slice.

## Method mapping

### `slide.slide.partner` (`models/slide_slide.py:7-42`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `user_input_ids`, `survey_scoring_success` fields | `10-11` | none | **Out of scope**: storage (pkg-db sidecar) and the compute wiring; the compute decision is below. |
| `_compute_survey_scoring_success` | `13-21` | `computeSurveyScoringSuccess` (`lib/completion.ts`, `index.ts`) | **Ported**: a membership succeeded when one of its answers has `scoring_success`; answers of other memberships are ignored and the input order is kept. The sudo search is the caller's. Evidence: `tests/completion.test.ts`; the flow test asserts the flag after a wrong and a right attempt. |
| `_compute_field_value` | `23-28` | `selectSlidesToMarkCompleted` | **Ported** for the extra decision: succeeded memberships are written `completed: True`; the generic ORM compute is out of scope. Evidence: `tests/completion.test.ts`. |
| `_recompute_completion` | `30-42` | `planCertifiedChannelPartners` | **Ported** for the channel membership selection: not-certified memberships matching a succeeded (partner, channel) pair, in search order. The `super()` recompute and the write are the caller's. Evidence: `tests/completion.test.ts`; `test_course_certification_stats.py`. |

### `slide.slide` (`models/slide_slide.py:45-171`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `name` field | `48` | none | **Out of scope**: storage; the compute is below. |
| `slide_category`, `slide_type` selection additions | `49-54` | none | **Out of scope**: stored selections (schema in pkg-db). |
| `survey_id` field | `55` | none | **Out of scope**: storage (pkg-db sidecar). |
| `nbr_certification` | `56` | `countCertificationSlides` (`lib/channel.ts`) | **Ported** for the count of published, non-category certification slides; the read_group and the stored compute are the caller's. Evidence: `tests/channel.test.ts`. |
| `is_preview` field | `57-58` | none | **Out of scope**: storage; the compute is below. |
| `_check_survey_id`, `_check_certification_preview` constraints | `60-67` | `checkSlideSurveyId`, `checkSlideCertificationPreview` in `@odoo/addon-slides` | **Ported elsewhere**: the SQL three-valued validators are in `packages/addon-slides/lib/constraints.ts`, not duplicated here. |
| `_compute_name` | `69-73` | `computeCertificationSlideName` (`lib/certification.ts`) | **Ported**: an unnamed slide takes the survey title; an existing name is kept. Evidence: `tests/certification.test.ts`. |
| `_compute_mark_complete_actions` | `75-79` over website_slides `222-236` | `computeMarkCompleteActions` | **Ported**: a certification slide is never markable by hand; other slides keep the base published/member/quiz/questions decision. `depends_context('uid')` is the caller's. Evidence: `tests/certification.test.ts`. |
| `_compute_is_preview` | `81-85` | `computeIsPreview` | **Ported**: a certification is never a preview, and a false preview stays false. Evidence: `tests/certification.test.ts`. |
| `_compute_slide_icon_class` | `87-91` over website_slides `337-352` | `computeSlideIconClass` | **Ported**: certification is 'trophy'; the base type map and its 'description' fallback are included to preserve the `super()` result. Evidence: `tests/certification.test.ts`. |
| `_compute_slide_type` | `93-98` over website_slides `354-381` | `computeSlideType` | **Ported**: the certification category wins with 'certification'; the document/media branches reproduce the base compute. Evidence: `tests/certification.test.ts`. |
| `create` | `100-106` | `selectSlidesToCertify` + `planChallengeCategoryWrites` | **Partially ported**: the slides with a survey to turn into certifications, then the challenge plan; the ORM create is out of scope. Evidence: `tests/certification.test.ts`, `tests/challenge.test.ts`. |
| `write` | `108-113` | `planChallengeCategoryWrites` | **Partially ported**: the `old - new` survey difference is the caller's input; the challenge writes are planned. Evidence: `tests/challenge.test.ts`. |
| `unlink` | `115-119` | `planChallengeCategoryWrites` with `unlink: true` | **Partially ported**: the reset of the unlinked surveys' challenges; the ORM unlink is out of scope. Evidence: `tests/challenge.test.ts`. |
| `_ensure_challenge_category` | `121-130` | `planChallengeCategoryWrites` (`lib/challenge.ts`) | **Ported** as a plan: old surveys reset to 'certification' first, current surveys move to 'slides' unless unlinking. The writes are the caller's. Evidence: `tests/challenge.test.ts`. |
| `_generate_certification_url` | `132-171` | `planCertificationUrls` (`lib/certification-url.ts`) | **Ported** for the decisions: only certification slides with a survey; a member reuses the latest attempt or creates one with the membership and a fresh invite token; a non-member creates a test answer. The creates, the token generation and the URL of a created answer are the caller's. Evidence: `tests/certification-url.test.ts`; `test_course_certification_failure.py`. |

### `slide.channel.partner` and `slide.channel` (`models/slide_channel.py:9-54`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `nbr_certification` related field | `12` | none | **Out of scope**: a related storage field. |
| `survey_certification_success` field | `13` | none | **Out of scope**: storage (pkg-db sidecar); its writes are mapped in completion. |
| `members_certified_count` | `19` | `computeMembersCertifiedCount` (`lib/completion.ts`) | **Ported** for the count per channel with a zero default; the read_group is the caller's. Evidence: `tests/completion.test.ts`; `test_course_certification_stats.py`. |
| `nbr_certification` | `20` | `countCertificationSlides` (`lib/channel.ts`) | **Ported** for the count; the read_group is the caller's. Evidence: `tests/channel.test.ts`. |
| `_remove_membership` | `22-36` over website_slides `843-860` | `planSlidePartnerDetach` (`lib/attempts.ts`) | **Ported** for the plan: the slide memberships of the removed (partner, channel) pairs and the user input ids that lose `slide_partner_id`. The search, the write, the unsubscribe and the archive are the caller's. Evidence: `tests/attempts.test.ts`. |
| `_compute_members_certified_count` | `38-48` | `computeMembersCertifiedCount` | **Ported**: certified memberships grouped by channel, 0 when absent. Evidence: `tests/completion.test.ts`; `test_course_certification_stats.py` asserts 1/0/1 across three courses. |
| `action_redirect_to_certified_members` | `50-54` over website_slides `646-673` | `buildCertifiedMembersAction` (`lib/actions.ts`) | **Ported** for the action values: certified search filter, channel domain, sample, the certification help text, and the single-channel display name and context default. The xml id lookup is the caller's. Evidence: `tests/actions.test.ts`. |

### `survey.user_input` (`models/survey_user.py:6-63`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `slide_id`, `slide_partner_id` fields | `9-13` | none | **Out of scope**: storage and indexes (pkg-db sidecar). |
| `create` | `15-19` | `planFailedAttempts` | **Partially ported**: create always runs the failed-attempt plan; the ORM create is out of scope. Evidence: `tests/attempts.test.ts`. |
| `write` | `21-25` | `planFailedAttempts` | **Partially ported**: the plan runs when `state` is written; the trigger and the write are the caller's. Evidence: `tests/attempts.test.ts`. |
| `_check_for_failed_attempt` | `27-63` | `planFailedAttempts` | **Ported** as a plan: done, failed answers with a slide partner; answers with attempts left are skipped (`hasAttemptsLeft`, addon-survey); the rest are mailed and their membership removed. Odoo resets the membership map inside the loop (`:46`), so only the last processed answer removes a membership; preserved. The search, the mail and `_remove_membership` are the caller's. Evidence: `tests/attempts.test.ts`; `test_course_certification_failure.py`. |

### `survey.survey` (`models/survey_survey.py:10-75`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `slide_ids` field | `13-15` | none | **Out of scope**: storage. |
| `slide_channel_ids`, `slide_channel_count` fields | `16-20` | `computeSlideChannelData` (`lib/channel.ts`) | **Ported** for the ids and the count; the access groups are the caller's. Evidence: `tests/channel.test.ts`. |
| `_compute_slide_channel_data` | `22-26` | `computeSlideChannelData` | **Ported**: channels mapped from the slides, deduplicated in first occurrence order, and their count. Evidence: `tests/channel.test.ts`. |
| `_unlink_except_linked_to_course` | `28-45` | `computeCertificationUnlinkError` (`lib/actions.ts`) | **Ported** for the guard message: existing surveys used by a certification slide, each with its courses rendered as a Python list like `mapped('name')`. The raise is the caller's. Evidence: `tests/actions.test.ts`; `test_course_certification_unlink.py`. |
| `action_survey_view_slide_channels` | `51-67` | `buildSurveyChannelsAction` | **Ported** for the action values: 'Courses', the single form or the filtered list, and `create: false` merged into the stored context. The xml id lookup and `ast.literal_eval` are the caller's. Evidence: `tests/actions.test.ts`. |
| `_prepare_challenge_category` | `73-75` | `prepareSlideChallengeCategory` (`lib/challenge.ts`) | **Ported**: 'slides' when a slide uses the survey, else 'certification'. This is the slides-survey override of the survey base method (survey `survey_survey.py:1241-1242`, already `prepareChallengeCategory` in addon-survey). Evidence: `tests/challenge.test.ts`. |

### Out of scope files

| Odoo 20 file or folder | Status |
| --- | --- |
| `__manifest__.py`, `views/`, `security/`, `data/` (mail template, gamification, demo, CSV), `static/` | **Out of scope**: manifest, views, access rules, mail templates, badge data, demo data and the frontend JS/SCSS. |
| `controllers/` | **Out of scope**: HTTP controllers. |
| `uninstall_hook` | **Out of scope**: registry cleanup. |

## Unknown

- No differential run against a live Odoo registry; every behavior is
  verified against the source and plain-value unit tests only.
- ORM compute/store/depends wiring, recompute triggers, searches,
  `_read_group`, sudo, `create`/`write`/`unlink`, the mail send, the token
  generation, the actions' xml ids and the access groups.
- The Python list rendering of course names is reproduced for quotes,
  backslashes, newlines, carriage returns and tabs; other non-printable
  characters are not escaped like Python's `repr`.
- Translation lookup: the English source strings are returned.
- Odoo's recordset tie order for `create_date` is the One2many order
  (`create_date desc`); equal timestamps keep the input order in the port.

## Intentional differences

- Odoo's `False` is `null`; ids are `bigint`.
- The plans return values instead of performing DML. `planCertificationUrls`
  returns the start URL only for an existing attempt: a created answer's URL
  needs the created record's access token, which is the caller's.
- `planChallengeCategoryWrites` returns the two write phases separately
  instead of replaying Odoo's sequential recordset writes.
- `planFailedAttempts` keeps Odoo's per-answer map reset quirk instead of
  fixing it, because the port preserves semantics.

## Verified versus unknown

**Verified** by `packages/addon-website-slides-survey/tests/` (62 tests across
7 files): the slide name from the survey, the certification mark-complete
lock, the preview flag, the icon map and certification trophy, the slide type
branches with the certification override, the slides-to-certify selection;
the challenge category plan (old reset, current slides, unlink, dedupe); the
certification URL plan (skip rules, latest attempt, equal-date order, member
create, missing membership, non-member test entry, token calls, order); the
failed-attempt plan (filters, attempts left, the map reset quirk, mail list)
and the membership detach plan; the scoring-success compute, the completed
selection, the certified channel partner plan and the certified member count;
the certified members action, the survey channels action and the unlink
guard message including the Python list rendering.

**Unknown**: everything listed under Unknown above.

## Evidence

- Odoo 20 at `67611077d3ee`:
  `addons/website_slides_survey/models/slide_slide.py:7-171`,
  `slide_channel.py:9-54`, `survey_user.py:6-63`,
  `survey_survey.py:10-75`;
  `addons/website_slides_survey/tests/test_course_certification_failure.py`,
  `test_course_certification_stats.py`, `test_course_certification_unlink.py`;
  `addons/website_slides/models/slide_slide.py:222-236,302-381`,
  `slide_channel.py:333-352,646-673,843-860`,
  `slide_slide_partner.py:50-55`, `slide_channel_partner.py:106-180`;
  `addons/survey/models/survey_survey.py:542-602,674-704,1190-1203`,
  `survey_user_input.py:22,226-228,269-275`;
  `odoo/orm/models.py:5744-5772,6081-6100`.
- Rewrite tests: `packages/addon-website-slides-survey/tests/`.
