# Survey user input, invites and mail

## Scope

Odoo 20's `survey` addon holds the survey questions, the answers of a
participant (`survey.user_input` and its lines), the statistics and the invite
wizard. This slice ports the pure computes, checks and plans of the files the
ticket names:

- `models/survey_user_input.py` (907 lines): the user input and line computes,
  the answer saving branches, the statistics and the conditional/post-submit
  flow.
- `wizard/survey_invite.py` (291 lines): the invite wizard, its recipient
  checks, the existing-answer warning and the mail preparation.

The ticket also names `survey_mail.py` and `survey_mail_registration.py`.
Neither exists in the pinned checkout: `survey_mail.py` was the old name of the
invite composer (`wizard/survey_mail_compose_message.py`, renamed to
`wizard/survey_invite.py` by commit `cb59cb0436bf` "[REF] survey: rename
invitation wizard to better match its business use"), and
`survey_mail_registration.py` is absent from the pinned tree and from the
`addons/survey` listings of the 10.0 to 18.0 release branches. Its behavior is
**unknown** and is not claimed here.

The behavior lives in `packages/addon-survey`, a tier 3 addon above
`addon-mail` (tier 2) in `.dependency-cruiser.cjs`. Its entry points are
`index.ts` (user input computes and checks), `statistics.ts`, `flow.ts`
(saving and post-submit flow), `invite.ts`, `mail.ts` and `email.ts`; its
`lib/` is private and the tests import only the root files.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/survey/`). Line numbers are that checkout's. Odoo test
references are `addons/survey/tests/`: `test_survey.py`,
`test_survey_invite.py`, `test_certification_flow.py` and `common.py`.

"Ported" means the pure body is in `addon-survey` and unit-tested; it does not
mean the ORM wiring, searches, writes, mail rendering or commits around it are
ported.

The repo convention applies throughout: Odoo naive datetimes are `Date`
values whose UTC fields carry the wall clock, Odoo `False` is `null`, and a
calendar date is a `'YYYY-MM-DD'` string.

## Method mapping

### `survey.user_input` (`models/survey_user_input.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_scoring_values` | `67-87` | `computeUserInputScoringValues` (`lib/user-input-scoring.ts`, `index.ts`; delegates to `computeScoringValues` in `lib/scoring.ts`) | **Ported**: the obtainable score per question type, the answered total, the percentage rounded like Python. Evidence: `tests/user-input-scoring.test.ts`; `test_partial_scores_simple_choice` (test_survey.py:312-350). |
| `_compute_scoring_success` | `89-92` | `computeScoringSuccess` | **Ported**: the percentage reaches `scoring_success_min`. |
| `_compute_survey_time_limit_reached` | `94-107` | `computeSurveyTimeLimitReached` (`lib/user-input-time.ts`) | **Ported** for the start plus the minute limit, never for a session answer. `now` is an input. Evidence: `tests/user-input-time.test.ts`; the time-limited survey of `test_survey_time_limits_results` (test_survey.py:1002-1047). |
| `_compute_question_time_limit_reached` | `109-124` | `computeQuestionTimeLimitReached` | **Ported** for the session question start plus the second limit. Evidence: same test; the boundary is derived from the source. |
| `_compute_attempts_info` | `125-167` | `planAttemptsInfo` (`lib/user-input-scoring.ts`) | **Ported** given the rows: the count and 1-based number per attempt with the SQL's NULL matching (same survey, done, not test, invite token, partner OR email). The search and writes are the caller's. Evidence: `tests/user-input-scoring.test.ts`; `test_answer_attempts_count` (test_survey.py:58-90). |
| `create` | `169-179` | none | **Out of scope**: ORM create with the predefined questions. |
| `action_resend` | `181-194` | `planResend` (`mail.ts`) | **Ported** for the wizard context values (resend mode, partner ids, comma-joined emails); the action is the caller's. |
| `action_print_answers` | `196-207` | none | **Out of scope**: portal URL and URL action. |
| `action_redirect_to_attempts` | `209-224` | none | **Out of scope**: window action and its context. |
| `_generate_invite_token` | `226-228` | none | **Out of scope**: a uuid, no pure decision. |
| `_mark_in_progress` | `230-235` | none | **Out of scope**: a write of now and the state. |
| `_mark_done` | `237-267` | `planMarkDone` (`mail.ts`) | **Partially ported**: the certification mail and badge decisions per answer, the badge ids and the inactive conditional questions to remove. The writes, the template send and the challenge search/cron are the caller's. Evidence: `tests/mail.test.ts`; `test_notify_subscribers` (test_survey.py:875-895), `test_certification_flow` (test_certification_flow.py:19-208). |
| `get_start_url`, `get_print_url` | `269-279` | none | **Out of scope**: portal URLs with the access token. |
| `_save_lines` | `281-307` | `planSaveLines` (`flow.ts`) | **Ported** for the existing-answer error and the type branch. Expands: `_save_line_simple_answer` `309-315` (the write or create is the caller's), `_save_line_choice` `317-332` (`planLineChoice`), `_save_line_matrix` `334-353` (`planLineMatrix`). Evidence: `tests/save-lines.test.ts`; `test_skipped_values` (test_survey.py:430-444), `test_multiple_choice_comment_not_skipped` (:446-468). |
| `_get_line_answer_values` | `355-375` | `computeLineAnswerValues` | **Ported**: the skipped empty answer, the choice/numerical/scale casts and the raw other values. Evidence: same tests. |
| `_get_line_comment_values` | `376-386` | `computeLineCommentValues` | **Ported**: a comment is a non-skipped char box line. Evidence: `test_multiple_choice_comment_not_skipped`. |
| `_prepare_statistics` | `389-489` | `prepareStatistics` (`statistics.ts`) | **Ported** for one user input: the scored question set, the per-section counts and the totals. The recordset loop and the translation are the caller's. Evidence: `tests/statistics.test.ts`; `test_simple_choice_question_answer_result` (test_survey.py:366-428). |
| `_multiple_choice_question_answer_result` | `491-501` | inside `prepareStatistics` | **Ported**: recordset equality is set equality (odoo/orm/models.py:6123-6138), a proper subset is partial, wrong lines only are incorrect. Evidence: as above. |
| `_simple_choice_question_answer_result` | `503-512` | inside `prepareStatistics` | **Ported**: correct, partial (wrong but scored), incorrect, skipped. Evidence: as above. |
| `_simple_question_answer_result` | `514-524` | inside `prepareStatistics` | **Ported**: skipped, correct, incorrect; an empty line recordset reads False and counts incorrect. Evidence: as above. |
| `_get_conditional_values` | `526-561` | `computeConditionalValues` (`lib/post-submit.ts`, `flow.ts`) | **Ported** given the survey maps: a randomized survey ignores them. Evidence: `tests/post-submit.test.ts`; the conditional survey of `test_get_pages_and_questions_to_show` (test_survey.py:732-821). |
| `_get_selected_suggested_answers` | `563-571` | `getSelectedSuggestedAnswers` | **Ported**: the selected answer ids, deduplicated like a recordset. |
| `_clear_inactive_conditional_answers` | `573-594` | `selectInactiveAnswerLineIds` | **Ported** for the lines to unlink; the unlink is the caller's. |
| `_get_inactive_conditional_questions` | `596-604` | `getInactiveConditionalQuestions` | **Ported**: a question with triggers and none selected. |
| `_get_print_questions` | `606-617` | `computePrintQuestionIds` | **Ported** given the session inactive questions; the survey questions keep their order. |
| `_get_next_post_submit_page_or_question` | `619-647` | `computeNextPostSubmitPageOrQuestion` | **Ported**: the page or question ids by layout, the loop after the last one, the next by sequence with a first fallback. Evidence: derived from the source; the controller uses it (addons/survey/controllers/main.py:334-346) and Odoo has no unit test for it. |
| `_get_post_submit_questions` | `649-669` | `computePostSubmitQuestions` | **Ported**: skipped mandatory questions plus triggered unanswered ones, sorted by sequence. Evidence: derived; no Odoo unit test. |
| `_is_last_post_submit_page_or_question` | `671-697` | `isLastPostSubmitPageOrQuestion` | **Ported**: one-page always, none left always, the single remaining one. Evidence: derived; no Odoo unit test. |
| `_notify_new_participation_subscribers` | `699-719` | `planParticipationMessages` (`mail.ts`) | **Ported** for the subtype gate, the followed surveys, the author and the English body; the message post is the caller's. Evidence: `tests/mail.test.ts`; `test_notify_subscribers` (test_survey.py:875-895). |

### `survey.user_input.line` (`models/survey_user_input.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_display_name` | `756-783` | `computeLineDisplayName` (`lib/user-input-display.ts`, `index.ts`) | **Ported** for every answer type, the shortened text box, the user-timezone datetime and the 'Skipped' fallback. The translation is the caller's. Evidence: `tests/user-input-display.test.ts`; `test_answer_display_name` (test_survey.py:91-135). |
| `_compute_answer_score` | `786-845` | `computeUserInputAnswerScore` (`lib/user-input-answer.ts`) | **Ported** for the suggestion and date/datetime/numerical branches and the session speed rating. Evidence: `tests/user-input-answer.test.ts`; `test_survey_time_limits_results` (test_survey.py:1002-1047), `test_survey_session_leaderboard` (:823-873). |
| `_check_answer_type_skipped` | `847-867` | `checkUserInputAnswerTypeSkipped` | **Ported** as the first failing message (null when valid): skipped XOR answered, zero numerical/scale allowed, value required. Evidence: `tests/user-input-answer.test.ts`. |
| `_get_answer_matching_domain` | `869-891` | `computeAnswerMatchingDomain` | **Ported** for the simple value operators and the suggested answer delegation (`survey_question.py:936-942`). Evidence: `tests/user-input-answer.test.ts`. |
| `_get_answer_value` | `892-907` | `computeAnswerValue` | **Ported**: the typed value per answer type. Evidence: same file. |

### `survey.invite` (`wizard/survey_invite.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_default_author` | `22-24` | none | **Out of scope**: an ORM default. |
| `_check_deadline_after_schedule` | `68-74` | `checkDeadlineAfterSchedule` (`lib/invite-recipients.ts`, `invite.ts`) | **Ported** as the validation message; the raise is the caller's. Evidence: `tests/invite-recipients.test.ts` (derived). |
| `_compute_send_email` | `76-79` | `computeSendEmail` | **Ported**: the composer opens for token surveys. `_inverse_send_email` (`81-82`) is a no-op. Evidence: `tests/invite-recipients.test.ts`; the send_email writes of `test_survey_invite` (test_survey_invite.py:111-145). |
| `_compute_existing_partner_ids` | `84-87` | `computeExistingPartnerIds` | **Ported**: the set intersection. Odoo's set order is replaced by the partner order (intentional difference). Evidence: `test_survey_invite`. |
| `_compute_existing_emails` | `89-94` | `computeExistingEmails` | **Ported**: the newline join of the text's emails that already have an answer. Set order replaced by first occurrence (intentional difference). Evidence: `tests/invite-recipients.test.ts`. |
| `_compute_existing_text` | `96-112` | `computeExistingText` | **Ported**: the exact customer and email warning texts. Evidence: `test_survey_invite` asserts the customer line. |
| `_compute_survey_start_url` | `114-118` | none | **Out of scope**: base URL and URL join. |
| `_compute_render_model` | `120-122` | none | **Out of scope**: a constant render model. |
| `_onchange_emails` | `124-140` | `planEmailsOnchange` | **Ported** for the login-only refusal, the formatted valid addresses and the invalid list message. Evidence: `tests/invite-recipients.test.ts`; `test_survey_invite_public` (test_survey_invite.py:219-238), `test_survey_invite_authentication_nosignup` (:147-172). |
| `_onchange_partner_ids` | `142-154` | `checkPartnerIdsOnchange` | **Ported** for the missing user account message given the searched partners. Evidence: `test_survey_invite_authentication_nosignup`. |
| `create` | `156-165` | none | **Out of scope**: ORM create copying the template subject and body. |
| `_compute_subject` | `167-173` | `computeInviteSubject` (`lib/invite-mail.ts`, `invite.ts`) | **Ported**: the template subject or 'Participate to <survey>'. Evidence: `tests/invite-mail.test.ts`; the mixed-language subject cases of `test_survey_invite_mixed_langs` (:362-467). |
| `_compute_attachment_ids` | `175-189` | none | **Out of scope**: template attachments. |
| `_prepare_answers` | `191-205` | `planPrepareAnswers` | **Ported**: reused answers in resend mode, one created answer per new partner and email, and the deadline values. The creates are the caller's. Evidence: `test_survey_invite`. |
| `_get_done_partners_emails` | `207-227` | `planDonePartnersEmails` | **Ported**: the invited partners and emails with the most recent answer for each. Evidence: `tests/invite-mail.test.ts` (derived). |
| `_get_answers_values` | `229-232` | part of `planPrepareAnswers` | **Ported**: `{ deadline }`. |
| `_send_mail` | `234-267` | `computeMailComputeLang`, `planMailValues` | **Ported** for the language flag, the sender resolution and error, and the mail.mail values (attachments, author, body, recipient ids or email_to, subject, scheduled date, layout xmlid). The field rendering, the layout encapsulation and the create are the caller's. Evidence: `tests/invite-mail.test.ts`; `test_survey_invite_email_from` (test_survey_invite.py:200-217). |
| `action_invite` | `269-298` | `planInviteRecipients` (`invite.ts`) | **Ported** for the recipient merge and the no-recipient error given the resolved partners; the partner search and the sends are the caller's. Evidence: `test_survey_invite_public`, `test_survey_invite_token` (:240-258). |

### `survey_mail.py` and `survey_mail_registration.py`

| Odoo 20 file | Status |
| --- | --- |
| `models/survey_mail.py` | **Not applicable**: absent from the pinned checkout. It is the pre-rename name of the invite composer; its behavior is mapped above as `wizard/survey_invite.py` (commit `cb59cb0436bf`). |
| `models/survey_mail_registration.py` | **Unknown**: absent from the pinned checkout and from the 10.0 to 18.0 `addons/survey` trees. No behavior is claimed. |

### Supporting ports

| Odoo or CPython helper | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `email_split_tuples` | `odoo/tools/mail.py:823-868` | `parseEmailTuples` (`lib/email.ts`, `email.ts`) | **Ported** for angle addresses, bare addresses and the space-separated fallback; groups and full RFC 2822 parsing are not. |
| `email_split` | `:870-873` | `emailSplit` | **Ported**. |
| `email_split_and_format` | `:875-878` | `emailSplitAndFormat` | **Ported**. |
| `email_normalize`, `_normalize_email` | `:894-928`, `:942-971` | `emailNormalize`, `normalizeEmailAddress` | **Ported** for the strict single-address rule, the ASCII local part lowercase and the domain lowercase. |
| `formataddr` | `:1048-1090` | `formatAddress` | **Ported** for the quoted/escaped ASCII name and bare address; IDNA domain encoding and RFC 2047 base64 names are not. |
| `textwrap.shorten` | CPython `Lib/textwrap.py` | `shorten` (`lib/textwrap.ts`) | **Ported** for the max_lines=1 path, mirrored from `packages/addon-mail/lib/textwrap.ts`. |
| `float_is_zero` | `odoo/tools/float_utils.py:170-197` | `floatIsZero` (`lib/round.ts`) | **Ported** with half-up rounding instead of Odoo's float_round epsilon handling. |
| Python `round` | CPython float rounding | `pythonRound` (`lib/python-round.ts`) | **Ported** as half-even on the exact IEEE 754 binary value (bigint mantissa/exponent decomposition); NaN and infinity raise like CPython. |
| `relativedelta(minutes=…, seconds=…)` | dateutil | `addMinutes`, `addSeconds` (`lib/dates.ts`) | **Ported**: exact spans. |
| `fields.Datetime.context_timestamp` | `odoo/fields.py` | `contextTimestamp` | **Ported** through `Intl`. |

## Out of scope

- Views, assets, the frontend, controllers and the portal, per the slice.
- ORM/DML: searches, creates, writes, unlinks and commits.
- The `survey.survey` methods used as inputs (`_create_answer`, `check_validity`,
  `_get_conditional_maps`, `get_start_url`, ...), the gamification challenge
  cron and the mail rendering/sending.
- Translations: the port returns the English source messages.

## Unknown

- Runtime parity with Odoo: there is no differential run. Expected values come
  from the Odoo source and its unit tests, re-asserted by this package's tests.
- `survey_mail_registration.py`: its model and behavior are not established.
- The email parser's non-ASCII cases: IDNA domains and RFC 2047 encoded names
  are not implemented, and address groups are not parsed.
- `floatIsZero` exactly at the rounding boundary: it is an approximation of
  Odoo's `float_round` epsilon handling, documented in its source comment.
- `pythonFloatString` for very large or exponent-form floats: Python's repr
  switches to an exponent where JS does not.
- A simple choice input with several answer lines: Odoo reads fields on the
  multi recordset (a singleton error in practice); the port reads the first
  line.
- The post-submit flow: no Odoo unit test exists; the cases are derived from
  the source and the controller usage.

## Intentional differences

- Odoo `False` is `null` (dates, emails, template ids); an empty recordset's
  Boolean fields read False.
- `computeExistingPartnerIds` and `computeExistingEmails` keep the input order
  instead of a Python set's arbitrary order; the sets contain the same values.
- The statistics compare selection ids as sets, like Odoo's recordset equality.
- `planAttemptsInfo` models the SQL's three-valued logic: two NULL identities
  never match, so an anonymous attempt counts zero others while its number is
  still one.
- `checkAnswerTypeSkipped` returns the ValidationError message instead of
  raising; the caller raises it.
- `toFloat` and `toInt` return `null` where Python `float()`/`int()` raise
  `ValueError`; this matches the validation callers that catch the error
  (survey_question.py:582-588), while `computeLineAnswerValues` raises on a
  malformed cast like the saving path (survey_user_input.py:355-375).
- `emailTo` stays `null` when the answer has neither a partner nor an email,
  as Odoo's `email_to` Char reads `False`.
- `planMailValues` returns `bodyHtml` before the optional layout encapsulation
  and hands the layout xmlid back to the caller.
