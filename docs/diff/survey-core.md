# Survey core

## Scope

Odoo 20 `survey` is a large addon: surveys, questions and pages, suggested
answers, user inputs and answer lines, scoring, sessions, certification
badges, the portal controllers and the website frontend. This slice adds the
pure behavior of the survey core models in `packages/addon-survey`, with
`lib/` private and six entry points at the package root: `index.ts`,
`statistics.ts`, `flow.ts`, `invite.ts`, `email.ts` and `mail.ts`. Tests
import only those entry points.

Odoo 20 has no `survey_stage.py` and no `survey_question_answer.py`: the
`survey.stage` model does not exist in this version and the
`survey.question.answer` model is defined at the bottom of
`survey_question.py` (`SurveyQuestionAnswer`, :856-942). The slice covers
both classes of `survey_question.py` plus `survey_survey.py`.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-survey` sits in tier 3, above `addon-mail` (tier 2), matching the
`survey` manifest dependency on `mail`. The package declares
`@odoo/addon-mail` but these pure functions need no mail helper at runtime.

Out of scope: views, assets, the frontend, controllers, the portal, report
templates, wizards and ORM/DML (create/write/copy/unlink, actions).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/survey/models/` and `addons/survey/tests/` unless
stated otherwise.

"Ported" means the pure body is in `addon-survey` and unit-tested; it does not
mean the ORM wiring is ported. A recordset is one value in the port: the
caller loops and supplies relations as ids.

## Method mapping

### `survey_survey.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_default_access_token` | `survey_survey.py:29-30` | `defaultAccessToken` | **Ported**: the caller's uuid generator is the token. No Odoo test. |
| `default_get` | `survey_survey.py:33-40` | `defaultSurveyGet` | **Ported**: an empty requested title takes the many2one context text. No Odoo test. |
| `_compute_background_image_url` | `survey_survey.py:214-217` | `computeSurveyBackgroundImageUrl` | **Ported**: only with both an image and a token. No Odoo test. |
| `_compute_scoring_max_obtainable` | `survey_survey.py:224-230` | `computeScoringMaxObtainable` | **Ported**: a question score, else the sum of positive suggested-answer scores. Evidence: the scored data of `test_survey.py:718-730` (scores 1..5) sums to 15. |
| `_compute_users_can_signup` | `survey_survey.py:232-235` | `computeUsersCanSignup` | **Ported**: signup only in the `b2c` scope. No Odoo test. |
| `_compute_survey_statistic` | `survey_survey.py:238-262` | `computeSurveyStatistic` | **Ported**: folds read_group rows per survey; averages divide by the answer count or 1. The SQL read_group is the caller's. No Odoo test asserts these fields. |
| `_compute_answer_duration_avg` | `survey_survey.py:265-282` | `computeAnswerDurationAvg` | **Ported**: the SQL average in seconds becomes hours, zero when absent. The query is the caller's. No Odoo test. |
| `_compute_page_and_question_ids` | `survey_survey.py:285-289` | `computePageAndQuestionIds` | **Ported**: split pages from questions and count the questions. Evidence: `test_survey_compute_pages_questions.py:11-73` (2 pages, 9 questions). |
| `_compute_is_attempts_limited` | `survey_survey.py:292-297` | `computeIsAttemptsLimited` | **Ported**: disabled for public no-login surveys and when a question is conditional. Evidence: `test_survey.py:58-91` creates an attempts-limited survey; `test_survey_flow_with_conditions.py:11-140` has conditional questions. |
| `_compute_session_answer_count` | `survey_survey.py:300-313` | — | **Gap**: a read_group count over user inputs filtered by session start; needs the ORM aggregate. |
| `_compute_session_question_answer_count` | `survey_survey.py:316-328` | — | **Gap**: a read_group count over answer lines; needs the ORM aggregate. |
| `_compute_session_code` | `survey_survey.py:331-338` | `computeSessionCode` | **Ported**: an existing code is kept, an empty one gets a unique generated code. Evidence: `test_survey.py:352-364` (30 surveys, unique non-empty codes). |
| `_compute_session_link` | `survey_survey.py:341-350` | `computeSessionLink` (with `joinUrl`) | **Ported**: the short session URL with a code, else the start URL. `joinUrl` ports `odoo/tools/urls.py:20-81` for the documented cases. No Odoo test. |
| `_compute_session_show_leaderboard` | `survey_survey.py:353-356` | `computeSessionShowLeaderboard` | **Ported**: a scored survey with a nickname-saving question. Evidence: `test_survey.py:823-873` builds such a session survey. |
| `_compute_has_conditional_questions` | `survey_survey.py:359-361` | `computeHasConditionalQuestions` | **Ported**: any triggering answer. Evidence: `test_survey_flow_with_conditions.py:11-140`. |
| `_compute_certification` | `survey_survey.py:364-367` | `computeCertification` | **Ported**: certification needs a scoring type. Evidence: `test_survey_ui_certification.py:23` configures certification with scoring. |
| `_compute_certification_give_badge` | `survey_survey.py:370-375` | `computeCertificationGiveBadge` | **Ported**: badge only with login and a certification. No direct Odoo test. |
| `_compute_scoring_type` | `survey_survey.py:378-383` | `computeScoringType` | **Ported**: a certification defaults to scoring without answers, an unset type to no scoring. Evidence: `test_certification_flow.py:19`. |
| `_compute_session_available` | `survey_survey.py:386-388` | `computeSessionAvailable` | **Ported**: live/custom, uncertified surveys. Evidence: `test_survey.py:823-873` uses a scored non-certified survey session. |
| `_compute_allowed_survey_types` | `survey_survey.py:391-401` | `computeAllowedSurveyTypes` | **Ported**: every type for survey users, none otherwise. The group check is the caller's. No Odoo test. |
| `_onchange_survey_type` | `survey_survey.py:404-426` | `onchangeSurveyType` | **Ported** as the values to write. No Odoo test. |
| `_onchange_session_speed_rating` | `survey_survey.py:429-433` | `planTimeLimitUpdates` + `updateTimeLimitFromSurvey` | **Ported**: every question is updated from the new speed-rating values. Evidence: `test_survey.py:897-951` (`test_survey_session_speed_reward_config_propagation`) and `:942-1010` (defaults on new questions). |
| `_onchange_restrict_user_ids` | `survey_survey.py:436-446` | `onchangeRestrictUserIds` | **Ported**: the responsible user joins the restricted users unless a manager. The group check is the caller's. No Odoo test. |
| `_check_scoring_after_page_availability` | `survey_survey.py:449-455` | `checkScoringAfterPageAvailability` | **Ported** as the error message. No Odoo test. |
| `_check_survey_responsible_access` | `survey_survey.py:458-474` | — | **Out of scope**: access rules (`_filtered_access`, record rules). |
| `create`, `write`, `copy`, `action_archive`, `action_unarchive` | `survey_survey.py:477-540` | — | **Out of scope**: ORM writes and actions. |
| `_create_answer`, `_check_answer_creation` | `survey_survey.py:542-626` | — | **Out of scope**: ORM/DML, access checks and answer creation. |
| `_prepare_user_input_predefined_questions` | `survey_survey.py:628-652` | `prepareUserInputPredefinedQuestions` | **Ported**: questions outside pages, then each page whole or sampled. `random.sample` is injected. Evidence: `test_survey_randomize.py:9-59` (3 of 5, 5 of 10, 2 of 2 -> 10 unique). |
| `_can_go_back` | `survey_survey.py:654-672` | `canGoBack` | **Ported**: the layout, setting, answer state, session flag, first section and first predefined question guards. Evidence: `test_survey.py:699-716` (answer created before the questions). |
| `_has_attempts_left` | `survey_survey.py:674-680` | `hasAttemptsLeft` | **Ported**: the attempts pool is only enforced outside public no-login surveys. No direct Odoo test. |
| `_get_number_of_attempts_lefts` | `survey_survey.py:682-704` | `getNumberOfAttemptsLeft` | **Ported**: limit minus done answers; the search_count is the caller's. Evidence: `test_survey.py:58-91` (limit 4 with 4 done). |
| `_get_pages_or_questions` | `survey_survey.py:707-721` | `getPagesOrQuestions` | **Ported**: sections for the section layout, predefined questions for a random survey without a session, otherwise the valid pages/questions. No direct Odoo test. |
| `_get_pages_and_questions_to_show` | `survey_survey.py:723-750` | `getPagesAndQuestionsToShow` | **Ported**: drops pages without a description and questions whose triggers are all invalid (page, wrong type, misplaced, invalid themselves). Evidence: `test_survey.py:732-819` (`test_get_pages_and_questions_to_show`). |
| `_get_next_page_or_question` | `survey_survey.py:752-815` | `getNextPageOrQuestion` | **Ported**: walks the ordered list forward or backward, skipping inactive questions and empty undescribed sections. Evidence: `test_survey_flow_with_conditions.py:11-140` (q04 is skipped once not triggered). |
| `_is_first_page_or_question` | `survey_survey.py:817-826` | `isFirstPageOrQuestion` | **Ported**: the first described section or the first question. No direct Odoo test. |
| `_is_last_page_or_question` | `survey_survey.py:828-853` | `isLastPageOrQuestion` | **Ported**: one-page surveys, the last item and inactive tails. No direct Odoo test. |
| `_get_survey_questions` | `survey_survey.py:855-896` | — | **Gap**: the layout dispatch is pure but the method searches/browses questions and intersects with the answer's predefined questions; the search part is not ported. |
| `_get_conditional_maps` | `survey_survey.py:898-911` | `getConditionalMaps` | **Ported**: question -> triggering answers and answer -> triggered questions. Evidence: `test_survey_flow_with_conditions.py:11-140`. |
| `_session_open` | `survey_survey.py:913-921` | — | **Out of scope**: access check, write and flush. |
| `_get_session_next_question` | `survey_survey.py:923-932` | — | **Out of scope**: group access and navigation over the most voted answers. |
| `_get_session_most_voted_answers` | `survey_survey.py:934-972` | `prepareMostVotedAnswers` | **Ported** (counting part): the most voted suggested answer per question, ties to the first seen. The fake user input and its lines are the caller's. No direct Odoo test. |
| `_prepare_leaderboard_values` | `survey_survey.py:974-1035` | — | **Gap**: search_read, session state and rendering fields; the score adjustment is not ported. Evidence of use: `test_survey.py:823-873` renders the leaderboard. |
| `check_validity` | `survey_survey.py:1037-1055` | `checkValidity` | **Ported** as the first error message: questions, scoring points, non-empty sections, active survey. No Odoo test. |
| actions `action_send_survey` to `action_end_session` | `survey_survey.py:1057-1188` | — | **Out of scope**: actions, mail composition, bus and session writes. |
| `get_start_url` | `survey_survey.py:1190-1191` | `getStartUrl` | **Ported**: `/survey/start/<token>`. Used across the controller tests. |
| `get_start_short_url` | `survey_survey.py:1193-1195` | `getStartShortUrl` | **Ported**: `/s/<first 6 characters>`. |
| `get_print_url` | `survey_survey.py:1197-1203` | `getPrintUrl` | **Ported**: `/survey/print/<token>`; the read access check is the caller's. |
| `_prepare_statistics` | `survey_survey.py:1205-1239` | `prepareSurveyStatistics` | **Ported**: success rate rounded to one decimal, totals and passed/failed counts. The read_group is the caller's. Evidence: `test_survey_results.py:126-151` exercises the per-question statistics; no Odoo test asserts this survey summary. |
| `_prepare_challenge_category` | `survey_survey.py:1241-1242` | `prepareChallengeCategory` | **Ported**: the `certification` category. No Odoo test. |
| `_create_certification_badge_trigger`, `_handle_certification_badges` | `survey_survey.py:1244-1296` | — | **Out of scope**: gamification goal/challenge records. |
| `_generate_session_codes` | `survey_survey.py:1298-1323` | `generateSessionCodes` | **Ported**: 4 to 10 digit codes, `code_count + 20` draws per round, excluded/existing codes removed. `random.randint` is injected. Evidence: `test_survey.py:352-364`. |
| `_get_supported_lang_codes` | `survey_survey.py:1325-1327` | `getSupportedLangCodes` | **Ported**: selected languages, else installed ones. No Odoo test. |

Field defaults are exported as `SURVEY_DEFAULTS` (`survey_survey.py:48,58,68,83,87,91,99,118,123,125`).

### `survey_question.py` - `SurveyQuestion`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `default_get` | `survey_question.py:51-59` | `defaultQuestionGet` | **Ported**: an unset time limit takes the survey's speed-rating values. Evidence: `test_survey.py:953-1000` (`test_survey_session_speed_reward_default_applied`). |
| `_check_question_type_for_pages` | `survey_question.py:237-240` | `checkQuestionTypeForPages` | **Ported** as the error message: a page has no question type. No Odoo test. |
| `_compute_question_placeholder` | `survey_question.py:247-251` | `computeQuestionPlaceholder` | **Ported**: choice/matrix questions and empty placeholders are cleared. No Odoo test. |
| `_compute_scale_min_label_placeholder` | `survey_question.py:254-256` | `computeScaleMinLabelPlaceholder` | **Ported**: `Label for <min>`. Translations not ported. No Odoo test. |
| `_compute_scale_max_label_placeholder` | `survey_question.py:259-261` | `computeScaleMaxLabelPlaceholder` | **Ported**: `Label for <max>`. No Odoo test. |
| `_compute_background_image` | `survey_question.py:264-267` | `computeBackgroundImage` | **Ported**: sections only. No Odoo test. |
| `_compute_background_image_url` | `survey_question.py:270-289` | `computeBackgroundImageUrl` | **Ported**: section image endpoint, else the page's, else the survey background URL. No Odoo test. |
| `_compute_question_type` | `survey_question.py:292-295` | `computeQuestionType` | **Ported**: pages have none, other questions default to simple choice. Evidence: `test_survey_compute_pages_questions.py:11-73` creates pages with no type and questions with types. |
| `_compute_question_ids` | `survey_question.py:298-304` | `computeQuestionIds` | **Ported**: the page's questions ordered by their survey index. Evidence: `test_survey_compute_pages_questions.py:11-73` (5 and 4 questions per page). |
| `_compute_page_id` | `survey_question.py:307-319` | `computePageId` | **Ported**: the last page before the question. Evidence: `test_survey_compute_pages_questions.py:70-73` (a moved question belongs to page 2). |
| `_compute_save_as_email` | `survey_question.py:322-325` | `computeSaveAsEmail` | **Ported**: only a char box with email validation. No Odoo test. |
| `_compute_save_as_nickname` | `survey_question.py:328-331` | `computeSaveAsNickname` | **Ported**: only a char box. No Odoo test. |
| `_compute_validation_required` | `survey_question.py:334-337` | `computeValidationRequired` | **Ported**: only char/number/date/datetime. No Odoo test. |
| `_compute_allowed_triggering_question_ids` | `survey_question.py:340-377` | `computeAllowedTriggeringQuestionIds` | **Ported**: earlier questions only for an existing question, every survey question for a new one, misplaced flag. The SQL sequence read and search are the caller's. Evidence: `test_survey.py:19-56` (`test_allowed_triggering_question_ids`). |
| `_compute_triggering_question_ids` | `survey_question.py:380-382` | `computeTriggeringQuestionIds` | **Ported**: answers map to their questions, deduplicated. Odoo returns a recordset in model order; the port keeps first-seen order. No Odoo test. |
| `_compute_is_scored_question` | `survey_question.py:385-406` | `computeIsScoredQuestion` | **Ported**: the null edge case, unscored surveys, correct date/datetime/number, any correct choice answer. Evidence: `test_survey_ui_certification.py:242-256` sets scored questions; `test_survey.py:718-730` builds the scored answers. |
| `_onchange_validation_parameters` | `survey_question.py:409-424` | `onchangeValidationParameters` | **Ported**: every parameter is reset. No Odoo test. |
| `copy`, `create`, `_unlink_except_live_sessions_in_progress` | `survey_question.py:426-454` | — | **Out of scope**: ORM copy/create, ondelete and access. |
| `validate_question` | `survey_question.py:456-490` | `validateQuestion` | **Ported**: dispatch by type, empty mandatory answers fail unless users can go back. Evidence: `test_survey.py:137-144` (`test_answer_validation_mandatory`). Odoo returns `{id: error}`; the port returns the message. |
| `_validate_char_box` | `survey_question.py:492-504` | `validateCharBox` | **Ported**: email format and length range. Evidence: `test_survey.py:198-231` (email and length cases). |
| `_validate_numerical_box` | `survey_question.py:506-517` | `validateNumericalBox` | **Ported**: number parsing and range. Evidence: `test_survey.py:172-196`. |
| `_validate_date` | `survey_question.py:519-541` | `validateDate` | **Ported**: date/datetime parsing and range. Evidence: `test_survey.py:146-170`. |
| `_validate_choice` | `survey_question.py:543-563` | `validateChoice` | **Ported**: mandatory (a comment may count), one answer for simple choice, known answers. Evidence: `test_survey.py:233-310` (multiple answers and comment scenarios). |
| `_validate_matrix` | `survey_question.py:565-573` | `validateMatrix` | **Ported**: every row answered when mandatory, rows and columns known. Evidence: `test_survey.py:137-144` includes the matrix type. |
| `_validate_scale` | `survey_question.py:575-580` | `validateScale` | **Ported**: mandatory scale unless users can go back. Evidence: `test_survey.py:137-144`. |
| `_are_valid_answers` | `survey_question.py:582-588` | `areValidAnswers` | **Ported**: integer, unique and known ids. No Odoo test. |
| `_index` | `survey_question.py:590-600` | `questionIndex` | **Ported**: the position in the survey list, -1 when absent (Odoo raises). Evidence: `test_survey_compute_pages_questions.py:70-73` relies on the ordering. |
| `_update_time_limit_from_survey` | `survey_question.py:602-630` | `updateTimeLimitFromSurvey` | **Ported**: non-customized questions take the survey values, matching customized ones stop being customized. Evidence: `test_survey.py:897-951`. |
| `_prepare_statistics` | `survey_question.py:632-675` | — | **Gap**: the per-question assembly, JSON serialization and print URLs are not ported; its sub-computes below are. Evidence: `test_survey_results.py:126-151`. |
| `_get_stats_data` | `survey_question.py:677-688` | `getStatsData` | **Ported**: dispatch by type; other types list the lines. Evidence: `test_survey_results.py:126-151` (scale). |
| `_get_stats_data_answers` | `survey_question.py:690-718` | `getStatsDataAnswers` | **Ported**: counts per answer plus the comment bucket; a line whose answer is not part of the question raises KeyError as in Odoo. No direct Odoo test. |
| `_get_stats_graph_data_matrix` | `survey_question.py:720-746` | `getStatsGraphDataMatrix` | **Ported**: rows by columns and one series per answer; a line outside the question's rows or answers raises KeyError as in Odoo. Evidence: `test_survey_results.py:54-124` builds matrix answers. |
| `_get_stats_data_scale` | `survey_question.py:748-769` | `getStatsDataScale` | **Ported**: one entry per scale value, skipped lines ignored. Evidence: `test_survey_results.py:126-151` (`test_statistics_scale`, including the skipped line). |
| `_get_stats_summary_data` | `survey_question.py:771-782` | `getStatsSummaryData` | **Ported**: merges the type summary and the scored summary. Evidence: `test_survey_results.py:126-151` (max 7, min 5, average 6). |
| `_get_stats_summary_data_choice` | `survey_question.py:784-800` | `getStatsSummaryDataChoice` | **Ported**: right and partial inputs; a strict subset of the correct answers is partial. No direct Odoo test. |
| `_get_stats_summary_data_numerical` | `survey_question.py:802-809` | `getStatsSummaryDataNumerical` | **Ported**: max, min and average rounded to 2 decimals. Evidence: `test_survey_results.py:126-151`. |
| `_get_stats_summary_data_scored` | `survey_question.py:811-821` | `getStatsSummaryDataScored` | **Ported**: the five most common values and the correct-input count. Evidence: `test_survey_results.py:126-151` (common values). |
| `_get_correct_answers` | `survey_question.py:823-854` | `getCorrectAnswers` | **Ported**: correct choice answer ids and the formatted numerical/date/datetime answer (en_US). The search_read is the caller's. Evidence: `test_survey.py:718-730` (`test_get_correct_answers`). |

Field defaults are exported as `QUESTION_DEFAULTS` (`survey_question.py:71,83,121,126-127,148-151`). The declarative SQL `models.Constraint` checks stay in storage and are out of scope.

### `survey_question.py` - `SurveyQuestionAnswer`

Odoo 20 has no `survey_question_answer.py`; the class is at `survey_question.py:856-942`.

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_display_name` | `survey_question.py:895-916` | `computeAnswerDisplayName` | **Ported**: "Question title : Answer label" elided to 90 characters, matrix answers keep only the label. Evidence: `test_survey.py:564-643` (`test_matrix_rows_display_name` and `test_suggested_answer_display_name`). |
| `_compute_value_label` | `survey_question.py:919-927` | `computeValueLabel` | **Ported**: the value, or a letter by answer index (A..Z) for image-only answers. No Odoo test. |
| `_check_question_not_empty` | `survey_question.py:930-934` | `checkQuestionNotEmpty` | **Ported** as the error message: exactly one of question_id and matrix_question_id. No Odoo test. |
| `_get_answer_matching_domain` | `survey_question.py:936-942` | `getAnswerMatchingDomain` | **Ported**: the matrix or choice filter domain. Evidence: `test_survey_results.py:54-124` filters answers by these domains through the controller. |

The answer sequence default is exported as `ANSWER_DEFAULTS` (`survey_question.py:877`).

## Verified versus unknown

**Verified** by `packages/addon-survey/tests/` (316 tests across 27 files):
the survey and question field defaults; the access token and default_get
helpers; the background image URLs; the scoring maximum; signup scope; the
survey statistic folding and answer duration; page/question splitting;
attempts limitation and the attempts helpers; certification, scoring type and
session availability; allowed types and the survey-type onchange; the
restricted-user onchange; the after-page scoring check; survey validity; the
start/short/print URLs; the statistics summary including half-to-even
rounding; session code generation and linking (with the Odoo urljoin
docstring cases); the most-voted answer counting; randomized predefined
questions (the Odoo randomize case); going back; page/question selection;
valid pages/questions and chained invalid triggers; next/previous navigation
across inactive questions and sections; first/last checks; conditional maps;
question placeholders, scale labels, background images, type defaults,
page/question ordering (the Odoo pages test), save-as and validation computes;
allowed triggering questions (the Odoo test), triggering question ids and
scored questions; validation parameter reset; question index and the whole
speed-rating propagation sequence of the Odoo test; every answer validator
with the Odoo date/number/email/length/choice/comment cases; answer display
names (the Odoo shorten cases); value labels; answer/question exclusivity; the
answer matching domains; scale statistics (the Odoo results test), stats
summaries, matrix and choice data, and correct answers (the Odoo test).
Expected values are transcribed from the Odoo source and the cited Odoo
tests; no differential run against a live Odoo is included in this slice.

**Unknown**: the ORM compute/store/`depends` wiring and recompute order;
multi-record recordsets; translations and locale output (`format_date` /
`format_datetime` are en_US, medium dates English, "Votes" untranslated);
the exact read_group/SQL grouping behind statistics and session counts;
Python set ordering for generated session codes (the port returns insertion
order); `url_join` beyond ordinary paths (absolute extras, unusual schemes,
query merging); Odoo's full `email_normalize` (RFC 5322 parsing, IDNA,
multiple addresses); Python `float()`/`int()` leniency (`nan`, `inf`,
whitespace forms) and date parser acceptance beyond `YYYY-MM-DD` /
`YYYY-MM-DD HH:MM:SS`; Python binary-float rounding in edge cases; the HTML
emptiness check behind `hasDescription` (the caller supplies the boolean);
recordset ordering of triggering question ids (first-seen in the port);
`random.sample` distribution; access rules; and the `is_time_limited`
None-versus-False distinction (the port takes concrete booleans).

## Intentional differences

- Odoo's `False` is `null` (dates, datetimes, strings, selection values);
  ids are numbers.
- One record at a time: Odoo loops over a recordset, the caller loops here.
- Constraint and validation methods return the error message instead of
  raising; the caller decides how to surface it.
- `getNumberOfAttemptsLeft` takes the done answer count; the port does not
  run `search_count`.
- `generateSessionCodes` returns an array (insertion order) with `null` for
  missing codes; Odoo returns an unordered set and `False`.
- `prepareMostVotedAnswers` ports only the vote counting, not the fake
  audience `user_input` and its lines.
- `computeAnswerDisplayName` uses `lib/textwrap.ts` (the CPython
  `textwrap.shorten` port); addon-mail keeps the same helper private (the
  entry-point boundary forbids importing it across packages).
- `getCorrectAnswers` takes the already-filtered `is_correct` search rows.
