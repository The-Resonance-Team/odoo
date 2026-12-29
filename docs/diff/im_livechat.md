# Live chat (im_livechat)

## Scope

Odoo 20 `im_livechat` provides live chat channels, chatbot scripts/steps,
visitor sessions, operator assignment, ratings, transcripts, digest KPIs and
the public/embed frontend. The Python side is 21 model files under
`addons/im_livechat/models/` plus controllers, QWeb/XML views/data, static
JS/SCSS and tests.

The manifest depends on `mail`, `digest`, `utm`, and `phone_validation`
(`addons/im_livechat/__manifest__.py`, pinned `odoo-old` ref `67611077d3ee`).
The rewrite has no `im_livechat` storage package in `pkg-db`; this slice adds
only pure/domain decisions in `packages/addon-im-livechat` (one root entry
point `index.ts`, private `lib/`, tests in `tests/`). It does not claim ORM,
controller, UI or database parity.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-im-livechat` sits in tier 4, above `addon-mail`/`addon-utm`/`addon-phone-validation`
(tier 2) and `addon-digest` (tier 3), matching the manifest deps. The package
declares no workspace dependency because every exported function takes plain
values.

Odoo references below are to `odoo-old/addons/im_livechat` at `67611077d3ee`.

"Ported" means the pure decision is in `addon-im-livechat` and unit-tested; it
does not mean ORM wiring, searches, access rules, bus payloads, controllers or
DML are ported.

## Method mapping

### `chatbot.script` (`models/chatbot_script.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_check_question_selection` | `:37-41` | none | **Out of scope**: ORM constraint raising `ValidationError`. |
| `_onchange_script_step_ids` | `:43-47` | none | **Out of scope**: form onchange. |
| `_compute_livechat_channel_count` | `:49-54` | none | **Out of scope**: `_read_group` over channel rules. |
| `_compute_first_step_warning` | `:56-72` | `computeFirstStepWarning`, `ALLOWED_FIRST_STEP_TYPES` | **Ported**: warning is `first_step_operator` when last welcome step forwards, `first_step_invalid` when last welcome step type is not allowed, else false. Evidence: unit tests for empty, forward, invalid text and allowed question cases. |
| `_get_welcome_steps` | `:127-149` | `getWelcomeSteps` | **Ported**: walks steps in order and stops after the first non-text step (inclusive). Evidence: unit tests. |
| `_post_welcome_steps` | `:151-172` | none | **Out of scope**: posts mail messages / mutates channel step. |
| `action_view_livechat_channels` | `:174-183` | none | **Out of scope**: window action. |
| `_validate_email` / `_validate_phone` | `:190-218` | none | **Out of scope**: delegates to mail/phone validation and posts chatbot messages. |
| `copy` / `create` / `write` | `:74-125` | none | **Out of scope**: ORM/DML. |

### `chatbot.script.step` (`models/chatbot_script_step.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| step type selection | `:23-33` | `CHATBOT_STEP_TYPES`, `ChatbotStepType` | **Ported** as the value list. Evidence: unit test. |
| `_compute_name` | `:52-59` | none | **Out of scope**: translated display name. |
| `_compute_triggering_answer_ids` | `:61-67` | none | **Out of scope**: ORM unlink command on invalid triggering answers. |
| `_compute_is_forward_operator_child` | `:69-92` | `computeIsForwardOperatorChild`, `getParentStep` | **Ported** for the parent-chain decision over plain step data (forward_operator/question_selection predecessors, desc sequence). Evidence: unit tests. ORM dependency graph / recordset traversal is not ported. |
| `create` | `:94-142` | none | **Out of scope**: sequence assignment on create. |
| `_chatbot_prepare_customer_values` | `:148-213` | none | **Out of scope**: reads channel messages, creates/writes partner, builds HTML description. |
| `_find_first_user_free_input` | `:215-225` | none | **Out of scope**: searches chatbot messages / access checks. |
| `_fetch_next_step` | `:227-269` | `fetchNextStep` | **Ported**: selects next step in same script by sequence; when selected answers exist applies triggering-answer domain; triggering answers grouped by owning step (OR within group, AND across groups). Evidence: unit test reproduces the docstring scenarios (A,C,E -> step 4; B,D,E -> no match) and edge cases. |
| `_get_parent_step` | `:271-289` | `getParentStep` | **Ported**: preceding-candidate match using triggering/answer relations as in Odoo. Evidence: unit test. |
| `_is_last_step` | `:291-302` | `isLastStep` | **Ported** for the pure decision (non-question and no next step => last). The channel/selected-answer lookup is the caller's input. Evidence: unit tests. |
| `_process_answer` / `_process_step` | `:304-363` | none | **Out of scope**: validates input, writes chatbot messages, posts messages, forwards operator. |
| `_store_script_step_fields` | `:365-368` | none | **Out of scope**: store serializer. |

### `chatbot.script.answer` (`models/chatbot_script_answer.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_display_name` | `:23-35` | `computeAnswerDisplayName` | **Ported** for the pure formatting: short-name context returns answer name; otherwise collapses newlines and shortens step message (width 26, placeholder ` [...]`) then prefixes answer name. Evidence: unit tests. The `textwrap.shorten` word-boundary behavior is approximated by character truncation (see intentional difference). |
| `_search_display_name` | `:37-43` | none | **Out of scope**: ORM domain search. |
| `_store_script_answer_fields` | `:45-46` | none | **Out of scope**: store serializer. |

### `im_livechat.channel` (`models/im_livechat_channel.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `BUFFER_TIME` | `:14` | `OPERATOR_BUFFER_TIME_SECONDS` | **Ported** constant (120 seconds). |
| defaults / selections | `:27-85` | `DEFAULT_BUTTON_TEXT`, `DEFAULT_WELCOME_MESSAGE`, max-sessions/rule action/enabled-condition selections | **Ported** as constants. |
| `_are_you_inside` | `:96-99` | `areYouInside` | **Ported**: membership check. Evidence: unit test. |
| `_get_channel_name` | `:394-403` | `computeLivechatChannelName` | **Ported**: chatbot uses script title; human uses visitor/guest name joined with agent livechat username/name. Evidence: unit tests. |
| `_get_operator_info` / `_get_operator` / `_get_less_active_operator` | `:405-640` | none | **Out of scope / unknown**: SQL/read_group operator selection, presence/RTC state, random choice. Not ported. |
| `_get_livechat_discuss_channel_vals` / member vals | `:336-392` | none | **Out of scope**: builds ORM commands, reads guest/user context. Name decision is ported separately. |
| rule `match_rule` / `_is_bot_configured` | `:699-741` | `ruleMatches`, `matchRule` | **Ported** for the pure predicate/order: URL regex, chatbot active/steps, chatbot enabled condition vs available operators, country-specific then fallback selection by sequence. Evidence: unit tests. ORM search and record evaluation are caller inputs. |
| rating/ongoing-session computes, actions, QWeb script, web_page | remaining | none | **Out of scope**: ORM computes/actions/rendering. |

### `discuss.channel` (`models/discuss_channel.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| status/outcome/failure/rating selections | `:45-170` | `LIVECHAT_STATUS/OUTCOMES/FAILURES/RATINGS` | **Ported** as values. |
| `_compute_livechat_is_escalated` | `:287-290` | `computeIsSessionEscalated` | **Ported**: more than one agent history. Evidence: unit test. |
| `_compute_livechat_outcome` | `:428-433` | `computeLivechatOutcome` | **Ported** as the decision (escalated wins, else failure). Evidence: unit tests. Odoo assigns to `self.livechat_outcome` inside the loop (recordset-level assignment) — the port returns the per-channel decision. |
| `_rating_selection_to_percentage` / SQL variant | `:292-303` | `ratingSelectionToPercentage` | **Ported**: `(rating - 1) * 100 / 4`, falsy -> null. Evidence: unit tests (1/3/5 -> 0/50/100). SQL form not ported. |
| duration / start hour / week day computes | `:275-286`, `:466-476` | `computeDurationHours`, `computeStartHour`, `computeWeekDay` | **Ported** for pure arithmetic; timezone/context timestamp selection stays in caller. Evidence: unit tests. |
| `_get_visitor_leave_message` | `:596-604` | `VISITOR_LEFT_MESSAGE` | **Ported** constant. |
| all other channel methods | remaining | none | **Out of scope / unknown**: ORM searches, bus notifications, RTC, mail posting, transcript rendering, message/guest/user sync. |

### `im_livechat.channel.member.history` (`models/im_livechat_channel_member_history.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `livechat_member_type` | `:13-18` | `LIVECHAT_MEMBER_TYPES`, `LivechatMemberType` | **Ported** values. |
| `_compute_help_status` | `:206-214` | `computeHelpStatus` | **Ported**. Evidence: unit tests. |
| `_compute_session_duration_hour` | `:216-227` | `computeMemberSessionDurationHours` | **Ported** for the clamped duration decision; message lookup is caller input. Evidence: unit test. |
| `_compute_has_call` / `_compute_call_duration_hour` | `:193-204` | `computeHasCall`, `computeCallDurationHour` | **Ported**. Evidence: unit test. |
| rating percentage helpers | `:171-182` | `ratingSelectionToPercentage` | **Ported** via shared helper. |
| other computes/actions/store fields | remaining | none | **Out of scope**: ORM depends, SQL compute helpers, store payloads, actions. |

### `digest` (`models/digest.py`)

| Odoo 20 method/field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_kpi_custom_settings` | `:63-72` | `getLivechatDigestKpiSettings` | **Ported** for the livechat-specific action/sequence/cross-company values. Evidence: exact-value unit test. The merge into super() settings is caller responsibility. |
| KPI compute methods | `:18-61` | none | **Out of scope**: read_group/search_count/SQL aggregates and access check. |

### Other models / surfaces

| Odoo 20 file | Status |
| --- | --- |
| `chatbot_message.py`, `discuss_call_history.py`, `discuss_channel_member.py`, `discuss_channel_rtc_session.py`, `im_livechat_expertise.py`, `mail_message.py`, `res_groups.py`, `res_partner.py`, `res_users.py`, `res_users_settings.py`, `ir_http.py`, `ir_qweb.py`, `ir_websocket.py`, `utm.py` | **Unknown / unported**: runtime, ORM, access, store payloads, bus/RTC, guest auth and UI integration. No pure decision extracted in this slice. |
| `controllers/*` | **Out of scope**: HTTP endpoints, CORS, attachment upload, chatbot polling, RTC, thread actions. |
| `views/*`, `static/*`, `data/*`, `demo/*`, `security/*`, `report/*`, i18n | **Out of scope**. |

## Intentional differences

- `computeAnswerDisplayName` shortens by character length after newline
  collapse; Odoo uses `textwrap.shorten` (word-boundary aware). This is marked
  as a small formatting difference; the width (26) and placeholder (` [...]`)
  match.
- `computeLivechatOutcome` returns the per-channel decision; Odoo's source
  assigns `self.livechat_outcome` inside the loop (recordset assignment).
- `ruleMatches` / `matchRule` evaluate plain rule objects supplied by the
  caller; Odoo evaluates ORM records and performs searches. The predicate logic
  is ported, not the query strategy.

## Unknown / requires follow-up

- Operator selection (`_get_operator`, `_get_less_active_operator`,
  `_get_available_operators_by_livechat_channel`) is SQL/read_group-heavy and
  depends on presence/RTC/call state; not ported.
- Chatbot runtime (`_process_answer`, `_process_step`, forwarding, mail
  posting, transcript) requires mail/discuss runtime.
- Guest auth and CORS controllers (`ir_http`, `controllers/cors/*`) are HTTP
  runtime concerns.
- Discuss channel/member store payloads and bus notifications are runtime
  integration.
- Database schema/models for im_livechat are not present in this workspace's
  `pkg-db` slice for this addon; storage parity is unknown.
- Rating/report aggregation SQL (`im_livechat.report.channel`, digest KPI
  SQL/read_group) is not ported.
