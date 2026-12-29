# Website event track quiz

## Scope

Odoo 20 `website_event_track_quiz` adds quizzes to event tracks: `event.quiz`
with questions and answers, quiz fields on `event.track` and
`event.track.visitor`, a community-menu compute on `event.event`, two JSON
quiz controllers, a leaderboard controller and the public front-end
interaction. This slice adds its pure behavior in
`packages/addon-website-event-track-quiz`: one root entry point,
`packages/addon-website-event-track-quiz/index.ts`, with `lib/` private.
Tests import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-website-event-track-quiz` sits in tier 4, above `addon-event` (tier 3),
matching the Odoo chain `website_event_track_quiz -> website_event_track ->
event`. The package imports `@odoo/addon-mail` for the shared `Domain` type
(`lib/event-track.ts`).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/website_event_track_quiz/`). Line numbers are that
checkout's. The addon's `tests/` directory does not exist in the pinned
source, so no Odoo test expectation could be ported; the package's own tests
transcribe the branches of the source methods.

"Ported" means the pure decision is in `addon-website-event-track-quiz` and
unit-tested; it does not mean the ORM wiring, storage, HTTP routes, views or
assets around it are ported. A recordset is one value in the port: the caller
loops.

## Method mapping

### `models/event_event.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_community_menu` | `:10-19` | `computeCommunityMenu` | **Ported, verified**: a changed event type copies its flag; otherwise the website menu enables/disables it; unchanged values are kept. Evidence: `tests/event-event.test.ts`. The `_origin` recordset and the writes are the caller's. |

### `models/event_quiz.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event.quiz` fields | `:8-19` | `EVENT_QUIZ_FIELDS`, `EVENT_QUIZ_DEFAULTS` | **Ported**: the addon-declared field names and the implicit `repeatable` False default. Asserted by `tests/event-quiz.test.ts`; storage is `pkg-db`'s. |
| `event.quiz.question` `_order` and fields | `:25-32` | `EVENT_QUIZ_QUESTION_ORDER`, `EVENT_QUIZ_QUESTION_FIELDS` | **Ported**: `quiz_id, sequence, id` and the field names. Asserted by `tests/event-quiz.test.ts`. |
| `_compute_awarded_points` | `:34-37` | `computeQuestionAwardedPoints` | **Ported, verified**: the sum of every answer's points, correct or not, zero without answers. Evidence: `tests/event-quiz.test.ts`. |
| `_compute_correct_answer_id` | `:39-42` | `computeCorrectAnswerIds` | **Ported, verified**: the ids of the answers flagged correct (Odoo assigns a recordset). Evidence: `tests/event-quiz.test.ts`. |
| `_check_answers_integrity` | `:44-50` | `checkAnswersIntegrity` | **Ported, verified**: exactly one correct answer, then at least two answers; returns the ValidationError message instead of raising. Evidence: `tests/event-quiz.test.ts`. |
| `event.quiz.answer` `_order`, fields and defaults | `:53-67` | `EVENT_QUIZ_ANSWER_ORDER`, `EVENT_QUIZ_ANSWER_FIELDS`, `EVENT_QUIZ_ANSWER_DEFAULTS` | **Ported**: `question_id, sequence, id`, the field names, `is_correct` False and `awarded_points` 0. Asserted by `tests/event-quiz.test.ts`. |

### `models/event_track.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| quiz fields | `:10-14` | `EVENT_TRACK_QUIZ_FIELDS` | **Ported**: the field names. Asserted by `tests/event-track.test.ts`; storage, groups and computes are not. |
| `_compute_quiz_id` | `:16-19` | `computeQuizId` | **Ported, verified**: the first quiz id or null. Evidence: `tests/event-track.test.ts`. |
| `_compute_quiz_questions_count` | `:21-24` | `computeQuizQuestionsCount` | **Ported, verified**: the number of questions of the track's quiz. Evidence: `tests/event-track.test.ts`. |
| `_compute_quiz_data` visitor domain | `:26-50` | `buildQuizVisitorDomain` | **Ported, verified**: public user searches the current visitor only, or null without one; a user with a visitor matches partner or visitor; without one, the partner. Evidence: `tests/event-track.test.ts`. The `track_id in` leaf, the `Domain.AND` and the `search_read` are the caller's. |
| `_compute_quiz_data` values | `:52-71` | `computeQuizData` | **Ported, verified**: tracks without a quiz are false/0; a track with one takes its visitor row (last row wins), or false/0 without a row. Evidence: `tests/event-track.test.ts`. |
| `action_add_quiz` | `:73-85` | `addQuizAction` | **Ported, verified**: the window action with `default_event_track_id` and `create: false`. Evidence: `tests/event-track.test.ts`. The xml id lookup is the caller's. |
| `action_view_quiz` | `:87-99` | `viewQuizAction` | **Ported, verified**: the form action on the track's quiz with `create: false`. Evidence: `tests/event-track.test.ts`. |

### `models/event_track_visitor.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| quiz fields | `:10-11` | `EVENT_TRACK_VISITOR_FIELDS`, `EVENT_TRACK_VISITOR_DEFAULTS` | **Ported**: `quiz_completed` (False) and `quiz_points` (0). Asserted by `tests/event-track.test.ts`; the model is storage. |

### `controllers/event_track_quiz.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `event_track_quiz_submit` | `:16-47` | `planQuizSubmit` | **Ported, verified**: a completed quiz returns `track_quiz_done`, an incomplete one its error, otherwise the visitor write values and the correction keyed by question id. Evidence: `tests/quiz-controller.test.ts`. The route, track fetch, visitor creation, sudo and write are the caller's. |
| `quiz_reset` | `:49-63` | `canResetQuiz`, `QUIZ_RESET_VALUES` | **Ported, verified**: managers always reset, others only a repeatable quiz (the caller raises Forbidden); the write clears completion and points. Evidence: `tests/quiz-controller.test.ts`. |
| `_get_quiz_answers_details` | `:65-81` | `getQuizAnswersDetails` | **Ported, verified**: one answer per question is required (unique question ids against the count) and the points are summed. Evidence: `tests/quiz-controller.test.ts`. The sudo search is the caller's. |

### `controllers/community.py`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| page sizes | `:13-14` | `LEADERBOARD_VISITORS_PER_PAGE`, `LEADERBOARD_PAGER_MAX_PAGES` | **Ported**: 30 visitors per page, 5 pager pages. Asserted by `tests/community-controller.test.ts`. |
| `_get_leaderboard` | `:56-88` | `computeLeaderboard` | **Ported, verified**: ranks the ordered points rows, skips missing visitors without consuming a position, filters on the case-insensitive searched name after consuming one, keeps top three and the current visitor position. Evidence: `tests/community-controller.test.ts`. The `_read_group` search and the visitor browse are the caller's. |
| `_get_community_leaderboard_render_values` | `:34-54` | `computeLeaderboardRenderValues` | **Ported, verified**: page count `ceil(count/30)`, current-visitor page and scroll flag, page 1 fallback, scope capped at 5, and the page slice. Evidence: `tests/community-controller.test.ts`. The pager dict, the slug URL and the rendering are the caller's. |

### `static/src/interactions/quiz.js`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `setup` track parsing | `:38-50` | `parseQuizTrackData` | **Ported, verified**: int ids with the Odoo fallbacks and the dataset string values kept as written (`"0"` is truthy). Evidence: `tests/quiz-interaction.test.ts`. The DOM query is the caller's. |
| `alertShow` message | `:76-82` | `quizAlertMessage` | **Ported, verified**: the incomplete message, the done message for `quiz_done` and the generic one otherwise; the notification service is the caller's. Evidence: `tests/quiz-interaction.test.ts`. The server sends `track_quiz_done`, which the interaction does not match; ported as written. |
| `onSubmitQuizClick` state | `:169-187` | `applyQuizSubmitResult` | **Ported, verified**: an error leaves state untouched; a result is merged with `quizPointsGained` and a completed result marks the track completed. Evidence: `tests/quiz-interaction.test.ts`. Odoo mutates; the port returns new objects. |

### `static/src/interactions/leaderboard.js`

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `start` | `:7-9` | none | **Out of scope**: `scrollIntoView` is a browser service, not a pure decision. |

## Gaps

- **Storage and ORM wiring (Gap)**: the models, tables, indexes, `ondelete`,
  access groups and the compute/store/depends triggers of `event.quiz`,
  `event.quiz.question`, `event.quiz.answer`, the `event.track` quiz fields
  and the `event.track.visitor` quiz fields. `pkg-db` owns storage; only the
  pure computes, the constraint and the field metadata are ported.
- **HTTP controllers (Gap)**: the six routes, the request rendering,
  `_fetch_track`, `_get_event_track_visitors(force_create=True)`, the sudo
  searches, the visitor writes and the Forbidden response. Their pure
  decisions are ported above.
- **Pager and URL (Gap)**: `website.pager`'s dict and the `ir.http` slug URL
  are not reproduced; `computeLeaderboardRenderValues` returns the page,
  scope and slice the pager is built from.
- **Domain normalization (Gap)**: Odoo's `Domain.AND` may insert an explicit
  `&` operator; the port returns the visitor domain and the caller appends
  the `track_id in` leaf (implicit left-to-right AND, as `addon-event` does).
- **JS interaction (Out of scope)**: `getQuizAnswers`, the render methods
  (`renderAnswersHighlightingAndComments`, `renderValidationInfo`),
  `resetQuiz`, `onAnswerClick`, `onResetQuizClick` and the interaction
  registration all query or mutate the DOM, call rpc or use services.
- **Views, assets, translations and data (Out of scope)**: the QWeb views and
  templates, SCSS, the template XML, the security CSV, the demo data and the
  i18n files.

## Verified versus unknown

**Verified** by `packages/addon-website-event-track-quiz/tests/` (51 tests
across six files): the community-menu branches; question awarded points,
correct answer ids and the integrity messages; the field lists, orders and
defaults; quiz id and question count; the four visitor-domain branches; quiz
data mapping including missing rows, tracks without a quiz and last-row-wins;
both form actions; the submit/reset/correction plans and reset permission; the
leaderboard ranking, search, missing visitors, top three, current position and
paging including the scroll flag and the scope cap; and the interaction alert
messages, track parsing and submit state merge. Expected values are
transcribed from the Odoo source; the reference addon has no tests and no
differential run against a live Odoo is included.

**Unknown**: the ORM compute/store/depends wiring and recompute triggers;
multi-record recordsets; translations and the exact localized messages; the
`website.pager` dict shape and page clamping; browser behavior of the
interaction; whether the template ever gives `data-completed` a non-string
value (the port keeps the Odoo truthiness); the `Domain.AND` normalization;
access groups and sudo behavior; and the real `website.visitor` display-name
values.

## Intentional differences

- Odoo's `False` is `null` (ids, texts, positions, search terms); ids are
  `bigint`.
- One record at a time: Odoo loops over a recordset, the caller loops here.
- Constraint failures return the ValidationError message; the reset
  permission returns a boolean instead of raising Forbidden.
- `applyQuizSubmitResult` returns new track and quiz objects instead of
  mutating them.
- `computeLeaderboard` returns entries with a visitor id instead of recordsets.
- `parseQuizTrackData` uses `Number.parseInt(value, 10)`; Odoo's radix-less
  `parseInt` would read a `0x` prefix as hexadecimal, which ids never have.
- `computeLeaderboardRenderValues` returns the paging decision instead of
  building the pager dict.
