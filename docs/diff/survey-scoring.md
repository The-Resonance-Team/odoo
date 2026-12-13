# Survey answers and scoring

## Scope

Odoo 20 `survey` has no `survey_answer.py`, `survey_answer_line.py`,
`survey_scoring.py` or `survey_scoring_answer.py`: the ticket names files from
an older Odoo layout. In the pinned Odoo 20 checkout the same behavior lives in
`survey_user_input.py` (`survey.user_input`, `survey.user_input.line`),
`survey_question.py` (`survey.question`, `survey.question.answer`) and
`survey_survey.py` (`survey.survey`). This slice ports the pure answer and
scoring functions of those files into `packages/addon-survey`, with `lib/`
private and six entry points at the package root: `index.ts`,
`statistics.ts`, `flow.ts`, `invite.ts`, `email.ts` and `mail.ts`. Tests
import only those entry points.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-survey` sits in tier 3, above `addon-mail` (tier 2), matching the
`survey` manifest dependency on `mail`. The package imports only the `Domain`
type from `@odoo/addon-mail` (`lib/user-input-answer.ts`); no pure function
in this slice needs a mail helper at runtime.

Out of scope: views, assets, the frontend, controllers, the portal and
ORM/DML, and the answer input flow (saving lines, conditional questions,
post-submit pages), question validation and the statistics tables/graphs.
Storage already exists in `packages/pkg-db`; storage is not behavior.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`; `addons/survey/` unless stated otherwise.

"Ported" means the pure body is in `addon-survey` and unit-tested; it does not
mean the ORM wiring is ported. A recordset is one value in the port: the
caller loops, injects the current datetime and decides whether to raise.

## Method mapping

### `survey_user_input.py` (the answer and line scoring)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_scoring_values` | `survey_user_input.py:67-87` | `computeScoringValues` | **Ported**: possible score is the best positive simple-choice answer, the positive multiple-choice answers, or the scored question score; no possible score resets both values; the percentage uses Python `round(..., 2)` and is zero when not positive. Evidence: `tests/test_survey.py:312-350` (`test_partial_scores_simple_choice`: 4 of 4 is 100%) and `tests/test_certification_flow.py:133` (7 of 8 is 87.5%). Half-to-even rounding is tested at 0.125 to 0.12. |
| `_compute_scoring_success` | `survey_user_input.py:89-92` | `computeScoringSuccess` | **Ported**: the percentage is at least the required minimum. Odoo depends on `survey_id`, not on `scoring_success_min`, so a stored value is not recomputed when the minimum changes (`tests/test_certification_flow.py:155-157`); the port takes the minimum explicitly. |
| `_prepare_statistics` | `survey_user_input.py:389-489` | `prepareUserInputStatistics` | **Ported** for one user input: scored questions are bucketed per section (page title or Uncategorized), comments count only when the question counts them, then the four totals are summed. Evidence: `tests/test_certification_flow.py:274-300` (one randomized question: Page 1, 1 correct) and `tests/test_survey.py:366-428`. The ORM grouping over several inputs is the caller's. |
| `_multiple_choice_question_answer_result` | `survey_user_input.py:491-501` | `classifyMultipleChoiceAnswer` | **Ported**: exact set of correct answers is correct, a non-empty proper subset partial, no correct but a wrong answer incorrect, else skipped. Odoo compares recordsets, so the port compares id sets. Evidence: `tests/test_certification_flow.py:136-150` (q05, 3 of 4 correct answers, totals Partially 1). |
| `_simple_choice_question_answer_result` | `survey_user_input.py:503-512` | `classifySimpleChoiceAnswer` | **Ported**: correct, partial when wrong but positively scored, incorrect for any other selected answer, skipped without one. Evidence: `tests/test_survey.py:366-428` (a_01 incorrect, a_02 and a_03 correct, a_04 partial). |
| `_simple_question_answer_result` | `survey_user_input.py:514-524` | `classifySimpleAnswer` | **Ported**: skipped when the line is skipped, correct when correct, else incorrect; an empty Odoo recordset reads as not skipped, so no line is incorrect. No direct Odoo test. |
| line `_compute_answer_score` | `survey_user_input.py:784-846` | `computeAnswerScore` | **Ported**: a suggested choice answer carries its score and correctness; date, datetime and numerical lines score the question score when equal to the correct answer (a zero answer never scores, as Python truthiness does); in a speed-rated session the score is halved after the limit or on a former question, else linearly reduced from full at 2s to half at the limit. Evidence: `tests/test_survey.py:1002-1047` (`test_survey_time_limits_results`: 5.0 at 2s, 3.75 at 31s, 2.5 at 61s for a 60s limit and 5 points) and `:823-874` (`test_survey_session_leaderboard`: 0.125). Dates are ISO strings the caller normalizes. |
| `_check_answer_type_skipped` | `survey_user_input.py:847-867` | `checkAnswerTypeSkipped` | **Ported** as the error message or null: skipped and answered are exclusive, zero is allowed for numerical and scale, an answered line needs a value of its type. Odoo raises ValidationError. No direct Odoo test; `tests/test_survey.py:430-445` (`test_skipped_values`) covers skipped saving, not this constraint. |
| `_get_answer_matching_domain` | `survey_user_input.py:869-890` | `getAnswerLineMatchingDomain`, `computeAnswerMatchingDomain` | **Ported**: text answers match with ilike, other simple answers with equality, a suggested answer delegates to its own domain. Evidence: the results filters of `tests/test_survey_results.py:110-125` (`test_results_page_filters_survey_user_input_line_model`). |
| `_get_answer_value` | `survey_user_input.py:892-907` | `getAnswerValue` | **Ported**: the value field of the answer type. Used by `survey_question.py:670` and the controller; covered indirectly by the results statistics test. |
| `_compute_survey_time_limit_reached`, `_compute_question_time_limit_reached` | `survey_user_input.py:94-123` | — | **Gap**: wall-clock datetimes and a relativedelta; pure enough to port with an injected now, but not part of the answer/scoring ticket. |
| `_compute_attempts_info`, `create`, `_mark_done`, `_save_lines`, `_save_line_*`, `_get_line_*`, `_get_conditional_values`, `_clear_inactive_conditional_answers`, `_get_print_questions`, `_get_next_post_submit_page_or_question`, `_notify_new_participation_subscribers` | `survey_user_input.py:125-186, 226-386, 526-719` | — | **Out of scope**: SQL groupings, ORM writes, the answer input and conditional flow, and mail notifications (other survey slices and `addon-mail`). |

### `survey_question.py` (scoring on questions and suggested answers)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_is_scored_question` | `survey_question.py:385-406` | `computeIsScoredQuestion` | **Ported**: a missing value or no-scoring survey is false; date/datetime need their correct answer, numerical a non-zero one; choice questions are scored when any suggested answer is correct; other types are false. No direct Odoo test. |
| `survey.question.answer._get_answer_matching_domain` | `survey_question.py:936-942` | `getSuggestedAnswerMatchingDomain` | **Ported**: the matrix domain carries the row, choice questions the suggested answer, other types are empty. Evidence: the matrix and choice filters of `tests/test_survey_results.py:54-108`. |
| `_prepare_statistics`, `_get_stats_data`, `validate_question` | `survey_question.py:456-631` (validation), `:632-822` (statistics helpers) | — | **Out of scope**: answer validation and statistics tables/graphs (JSON, translations, chart data). The per-input correctness totals are in `prepareUserInputStatistics`. |

### `survey_survey.py` (survey-level scoring configuration)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_scoring_max_obtainable` | `survey_survey.py:224-230` | `computeScoringMaxObtainable` | **Ported**: a question counts for its own score when non-zero, else for its positive suggested answers. No direct Odoo test. |
| `_compute_session_show_leaderboard` | `survey_survey.py:352-356` | `computeSessionShowLeaderboard` | **Ported**: a scoring survey with any nickname question. `tests/test_survey.py:823-874` renders the leaderboard but does not assert this compute. |
| `_compute_certification` | `survey_survey.py:363-367` | `computeCertification` | **Ported**: no scoring clears the certification flag. No direct Odoo test. |
| `_compute_scoring_type` | `survey_survey.py:377-383` | `computeScoringType` | **Ported**: a certification with no scoring becomes scoring without answers, an unset type becomes no scoring. No direct Odoo test. |
| `_check_scoring_after_page_availability` | `survey_survey.py:448-455` | `checkScoringAfterPageAvailability` | **Ported** as the error message listing every failing survey, or null. Odoo raises ValidationError. No direct Odoo test; `tests/test_survey_controller.py:15-120` creates an after-page survey but does not combine it with roaming. |
| `check_validity` scoring block | `survey_survey.py:1042-1045` | `checkSurveyScoringValidity` | **Ported** as the error message or null: a scored survey needs a positive obtainable score. Odoo raises UserError. No direct Odoo test. |
| `_prepare_statistics` | `survey_survey.py:1205-1234` | `computeGlobalSuccessStatistics` | **Ported**: the `scoring_success` read_group is passed in as counts; the success rate is one decimal, zero without answers, with the finished/failed/passed counts. No direct Odoo test. |
| `_prepare_leaderboard_values` | `survey_survey.py:974-1040` | — | **Gap**: leaderboard animation values; the arithmetic is pure but the only Odoo evidence is that rendering does not crash (`tests/test_survey.py:823-874`). |
| `_prepare_user_input_predefined_questions` | `survey_survey.py:628-650` | — | **Out of scope**: randomized question selection (input/randomization slice). |
| SQL constraints (`_certification_check`, `_scoring_success_min_check`) | `survey_survey.py:188-194` | — | **Out of scope**: ORM/SQL constraints; the schema slice already stores them. |

## Verified vs unknown

Verified against Odoo test cases: the scoring percentage and success
(`test_partial_scores_simple_choice`, certification 87.5%), the statistics
buckets and totals (certification flow, `test_simple_choice_question_answer_result`),
the answer score for choices and the speed rating (`test_survey_session_leaderboard`,
`test_survey_time_limits_results`) and the answer matching domains (results
filters).

Unknown or unverified: `computeScoringMaxObtainable`, `computeCertification`,
`computeScoringType`, `computeSessionShowLeaderboard`,
`checkScoringAfterPageAvailability`, `checkSurveyScoringValidity`,
`computeGlobalSuccessStatistics`, `computeIsScoredQuestion` and
`checkAnswerTypeSkipped` have no direct Odoo test; their ports follow the
source but are not proven against a running Odoo. The port also does not model
Odoo's multi-record behavior: a simple-choice result reads the first line, a
missing session start time is not modelled (Odoo would raise), and Python
float/date coercion is replaced by ISO strings and numbers the caller
normalizes.
