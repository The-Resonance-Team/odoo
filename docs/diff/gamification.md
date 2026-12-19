# Gamification

## Scope

Odoo 20 `gamification` evaluates users with goals assigned through
challenges, grants badges and tracks karma with ranks. The rewrite adds
`packages/addon-gamification`: one root entry point,
`packages/addon-gamification/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-gamification` sits in tier 3, above `addon-mail` (tier 2), the only
module the Odoo manifest depends on; the port itself imports no other package.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/gamification/`). Line numbers are that checkout's.

"Ported" means the pure body is in `addon-gamification` and unit-tested; it
does not mean the ORM wiring, views, data, mail or SQL around it are ported.
The functions take plain values (ids, numbers, ISO date strings, plain
records), never a recordset or an environment.

## Method mapping

### `gamification.badge` (`models/gamification_badge.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields, selections and the permission constants | `14-82` | `CAN_GRANT`, `NOBODY_CAN_GRANT`, `USER_NOT_VIP`, `BADGE_REQUIRED`, `TOO_MANY` | **Out of scope** for storage; the five constants are **Ported**. |
| `_get_owners_info` | `87-116` | `computeOwnersInfo` | **Ported** for the mapping: per badge the grant count, the distinct owner count and their ids, with zeroes and an empty list for an ownerless badge. The `_read_group` is out of scope; the unique owner order is not Odoo's contract. Evidence: `tests/badge.test.ts`. |
| `_get_badge_user_stats` | `118-141` | `computeBadgeUserStats` | **Ported**: the four counters, with the month starting on its first day and `create_date.date()` compared as a UTC date string. Only a lower bound is compared, so a future timestamp still counts as this month (Odoo's behavior). `today` is supplied. Evidence: `tests/badge.test.ts`. |
| `_remaining_sending_calc` | `143-158` | `remainingSending` | **Ported**: 0 when the badge cannot be granted, -1 without a limit, otherwise limit minus this month's sends. Evidence: `tests/badge.test.ts`. |
| `check_granting` | `160-179` | `checkGranting` | **Ported** as an error descriptor per permission code (`cannot_send`, `not_allowed`, `missing_badges`, `too_many`, `unknown`). Raising `UserError` with translated text is the caller's. Evidence: `tests/badge.test.ts`. |
| `_can_grant_badge` | `181-202` | `canGrantBadge` | **Ported**: administrator bypass, the nobody/users/having rules and the monthly limit. Evidence: `tests/badge.test.ts`. |

### `gamification.badge.user` (`models/gamification_badge_user.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `15-25` | none | **Out of scope**: storage. |
| `_send_badge` | `28-53` | none | **Out of scope**: template rendering and mail notification. |
| `_notify_get_recipients_groups` | `55-62` | none | **Out of scope**: mail recipient groups. |
| `create` | `64-67` | `checkGranting` | **Ported** for the decision: `check_granting` runs for each badge before the create. The ORM create is out of scope. |
| `_mail_get_partner_fields` | `69-70` | none | **Out of scope**: mail. |

### `gamification.challenge.line` (`models/gamification_challenge_line.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and related fields | `11-28` | none | **Out of scope**: storage. |

### `gamification.challenge` (`models/gamification_challenge.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `start_end_date_for_period` | `20-53` | `startEndDateForPeriod` | **Ported**: Monday-to-Monday weeks, calendar months and years; periodic dates are datetime strings at midnight because Odoo uses `fields.Datetime.to_string` on dates, and 'once' returns the challenge dates untouched. `today` is supplied. Evidence: `tests/challenge.test.ts`. |
| `default_get` | `69-75` | `defaultChallengeUserDomain` | **Ported**: the exact Python-repr domain string. |
| Fields | `77-146` | none | **Out of scope**: storage. |
| `_compute_user_count` | `148-165` | none | **Out of scope**: SQL with the active-user join. |
| `REPORT_OFFSETS` and `_get_next_report_date` | `167-185` | `nextReportDate` | **Ported**: a day, a week, a clamped month or a clamped year offset; never/onchange have no date. Evidence: `tests/challenge.test.ts`. |
| `_get_report_template` | `187-191` | none | **Out of scope**: xmlid lookup. |
| `create` | `193-203` | `challengeUserDomainCommands` | **Ported** for the x2m command extension after the domain search. The `ast.literal_eval` of the domain is a **Gap** (no Python literal parser). |
| `write` | `205-231` | `challengeStateWriteEffect`, `challengeUserDomainCommands` | **Ported** for the state branch (start, done, reset, reset blocked by an unfinished goal) and the user commands; the ORM writes are out of scope. Evidence: `tests/challenge.test.ts`. |
| `_cron_update` | `233-262` | `planChallengeCron` | **Ported** for the two searches: start due drafts, close overdue in-progress challenges. The cron and `_update_all` are out of scope. Evidence: `tests/challenge.test.ts`. |
| `_update_all` | `264-314` | none | **Out of scope**: presence SQL, goal updates, reports and reward writes. |
| `_get_challenger_users` | `316-318` | none | **Gap**: `ast.literal_eval` of a Python domain has no port here; callers pass the searched ids. |
| `_recompute_challenge_users` | `320-329` | `planChallengeUserRecompute`, `challengeUsersChanged` | **Ported** for the plan: a domain challenge whose user id set changed is rewritten. Odoo 20 compares recordsets with set equality. Evidence: `tests/challenge.test.ts`. |
| `action_start` | `331-333` | `challengeStateWriteEffect` | **Ported** as the 'start' effect; the write is out of scope. |
| `action_check` | `335-345` | none | **Out of scope**: unlink and full update. |
| `action_report_progress` | `347-351` | none | **Out of scope**: mail reports. |
| `action_view_users` | `353-359` | `challengeUsersAction` | **Ported** as the action values with the xmlid kept as data. Evidence: `tests/actions.test.ts`. |
| `_generate_goals_from_challenge` | `361-435` | `planChallengeGoals` | **Ported** as a plan: goals per line and participant without one for the period, initial current just below/above the target, reminder delay, and the removal of users no longer participating. The creates, unlinks and `update_goal` are out of scope; the Python set iteration order is not preserved. Evidence: `tests/goal-generation.test.ts`. |
| `_get_serialized_challenge_lines` | `437-582` | `serializeChallengeLines`, `sortRankingGoals` | **Ported** for the serialization: period and restrict filters, personal early exit on an unreached goal, ranking sort by completeness then current, ranks, own goal, `restrict_top` and the three-entry board padding. The searches and reads are out of scope. Odoo's `own_goal_id = False,` tuple typo is an intentional difference (false). Evidence: `tests/challenge-ranking.test.ts`. |
| `report_progress` | `584-638` | none | **Out of scope**: template rendering, mail posts and notifications. |
| `accept_challenge` | `640-645` | `acceptChallengeCommands` | **Ported** as the x2m commands (unlink the invitation, link the user); the message and goal generation are the caller's. Evidence: `tests/challenge.test.ts`. |
| `discard_challenge` | `647-652` | `discardChallengeCommands` | **Ported** as the invitation unlink command. |
| `_check_challenge_reward` | `654-745` | `challengeEnded`, `planChallengeRewards` | **Ported** for the ended test and the reward plan: success badge per fully successful user (realtime duplicate guard), top-three special badges, and the two "nobody" message conditions. Badge creates, sends and chatter are out of scope. The ended test keeps Odoo's quirk that a periodic end is a datetime string and never equals yesterday's date string. Evidence: `tests/challenge-reward.test.ts`, `tests/challenge.test.ts`. |
| `_get_topN_users` | `747-802` | `computeTopNUsers` | **Ported**: every goal reached first, then total completeness (higher goals can pass 100, lower goals add 0 or 100), keep the successful prefix unless `reward_failure`, pad with false to N. The goal search is out of scope. Evidence: `tests/challenge-ranking.test.ts`. |
| `_reward_user` | `804-808` | `challengeRewardBadgeValues` | **Ported** as the badge user values; create and send are out of scope. Evidence: `tests/badge.test.ts`. |

### `gamification.goal.definition` (`models/gamification_goal_definition.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `DOMAIN_TEMPLATE` and fields | `7-64` | `DOMAIN_TEMPLATE`, `buildFieldDomain` | **Ported** for the template and its two type filters; storage is out of scope. Evidence: `tests/goal-definition.test.ts`. |
| `_check_computation_mode` | `66-82` | `validateComputationMode`, `isSumSupportedTtype` | **Ported** as descriptors: only sum goals are checked, a sum needs a field and the field must be integer, float or monetary. The `ValidationError` with joined translated messages is the caller's. Evidence: `tests/goal-definition.test.ts`, after `test_40_create_challenge_with_sum_goal` (`tests/test_challenge.py`). |
| `_compute_full_suffix` | `84-93` | `computeFullSuffix` | **Ported**: currency symbol (or `¤`) and suffix joined by a space; the company currency is supplied. Evidence: `tests/goal-definition.test.ts`. |
| `_check_domain_validity` | `95-116` | none | **Gap**: needs `safe_eval` and the ORM domain validation against a model. |
| `_check_model_validity` | `118-136` | none | **Out of scope**: registry and field introspection. |
| `create` and `write` | `141-158` | none | **Out of scope**: ORM create/write around the checks above. |

### `gamification.goal` (`models/gamification_goal.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `17-64` | none | **Out of scope**: storage. |
| `_compute_color` | `66-75` | `computeGoalColor` | **Ported**: 2 for a failed goal past its end date, 5 for a reached one, else 0. Evidence: `tests/goal.test.ts`. |
| `_get_completion` | `77-89` | `computeCompleteness` | **Ported**: higher goals are a capped percentage with CPython `round(..., 2)`, lower goals are binary. Evidence: `tests/goal.test.ts`, `tests/dates.test.ts` for the rounding. |
| `_check_remind_delay` | `91-114` | `remindDelayWriteValues` | **Ported** for the date decision: a due reminder returns `{ to_update: True }`. The report render and mail are out of scope. Evidence: `tests/goal.test.ts`. |
| `_get_write_values` | `116-133` | `goalWriteValues` | **Ported**: unchanged writes nothing, a reached target sets reached without closing, a missed target past the end date fails and closes. Evidence: `tests/goal.test.ts`. |
| `update_goal` | `135-248` | none (uses `goalWriteValues`, `remindDelayWriteValues`) | **Out of scope** for the ORM searches, read groups, `safe_eval` Python code, writes and commits; the pure value decisions it calls are ported. |
| `action_start`/`action_reach`/`action_fail`/`action_cancel` | `250-277` | none | **Out of scope**: ORM writes; the states themselves are storage. |
| `create` | `279-280` | none | **Out of scope**: context flag. |
| `write` | `282-299` | `goalWriteError`, `shouldReportGoalProgress` | **Ported** for the guards: a started goal cannot change definition or user, and a non-zero current value on an 'onchange' challenge reports progress. The writes and mail are out of scope. Evidence: `tests/goal.test.ts`. |
| `get_action` | `300-337` | `manualGoalAction`, `filterFormViews`, `goalDefinitionAction` | **Ported** for the manual wizard action values and the form-view filter; reading the linked action and `safe_eval` of the res id field are out of scope. Evidence: `tests/goal.test.ts`, `tests/actions.test.ts`. |
| `_mail_get_partner_fields` | `339-340` | none | **Out of scope**: mail. |

### `gamification.karma.rank` (`models/gamification_karma_rank.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields and the karma constraint | `13-27` | `checkKarmaMin` | **Out of scope** for storage; the `karma_min > 0` check is **Ported**. |
| `_compute_rank_users_count` | `29-33` | `countUsersByRank` | **Ported** for the count mapping; the read group is out of scope. |
| `create` | `36-42` | `createRecomputeMinKarma` | **Ported** for the recompute threshold `max(min(karma_min), 1)`; the search and write are out of scope. Evidence: `tests/karma-rank.test.ts`. |
| `write` | `44-59` | `rankWriteRecomputeRange` | **Ported**: lower/upper bounds from the old and new minimum, and only the lower bound when the rank order changed; the search and write are out of scope. Evidence: `tests/karma-rank.test.ts`. |
| `_can_return_content` | `61-74` | none | **Out of scope**: `/web/image` access. |

### `gamification.karma.tracking` (`models/gamification_karma_tracking.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `18-34` | none | **Out of scope**: storage. |
| `_compute_gain` | `37-40` | `computeGain` | **Ported**: new value minus old value or zero. Evidence: `tests/karma.test.ts`, after `test_user_tracking`. |
| `_compute_origin_ref_model_name` | `42-48` | `originRefModelName` | **Ported**. |
| `create` | `51-68` | `normalizeTrackingValues`, `normalizeTrackingValuesList` | **Ported** for the value normalization: old value from the user karma when a user is given, and gain folded into a new value. The ORM create is out of scope. Evidence: `tests/karma.test.ts`. |
| `_consolidate_cron` | `71-74` | `consolidationWindow` | **Ported** for the window (the month two months before today); the cron is out of scope. Evidence: `tests/karma.test.ts`, after `test_consolidation_cron` (`freeze_time('2021-02-02')`). |
| `_process_consolidate` | `76-130` | `consolidationReason` | **Out of scope** for the SQL insert, the search and the unlink; the reason string it writes is **Ported**. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Fields | `10-18` | none | **Out of scope**: storage. |
| `_compute_karma` | `21-46` | `computeKarma` | **Ported** for the latest-tracking value (0 without trackings); the SQL and the rank recompute are out of scope. Evidence: `tests/karma.test.ts`. |
| `_get_user_badge_level` | `48-69` | none | **Out of scope**: SQL grouping of the badge levels. |
| `create` | `71-85` | `karmaTrackingFromUserCreate` | **Ported** for the tracking rows of a truthy initial karma. Evidence: `tests/karma.test.ts`, after `test_user_as_erp_manager`. |
| `write` | `87-97` | `karmaTrackingFromUserWrite` | **Ported** for the tracking rows of a changed karma. |
| `_add_karma` | `99-102` | `karmaTrackingFromAddKarma` | **Ported**. |
| `_add_karma_batch` | `104-125` | `planKarmaTracking` | **Ported**: origin (source or current user), reason fallback, `reason (display_name #id)` text and `model,id` reference. The create is out of scope. Evidence: `tests/karma.test.ts`, after `test_user_tracking`. |
| `_get_user_ids_ranked_by_karma` | `127-157` | `rankUserIdsByKarmaGain` | **Ported** for the ordering: gain sum in the period descending, then user id descending, with limit/offset. The SQL is out of scope. Evidence: `tests/karma.test.ts`, after `test_get_user_ids_ranked_by_karma`. |
| `_get_tracking_karma_gain_position` | `159-216` | `computeKarmaGainPositions` | **Ported** for the positions: gain totals and row numbers over the domain users, filtered to the selected ones. The SQL is out of scope; tie order is unspecified in both. Evidence: `tests/karma.test.ts`, after `test_computation_gain`. |
| `_get_karma_position` | `218-258` | none | **Out of scope**: SQL window over the total karma. |
| `_rank_changed` | `260-272` | `shouldNotifyRankChange` | **Ported** for the decision (a positive rank minimum notifies); the mail template send and install mode are out of scope. |
| `_recompute_rank` | `274-304` | `planRankRecompute`, `rankForKarma`, `shouldRecomputeRankInBulk` | **Ported**: the per-user assignment loop and the three-times-ranks bulk switch. The writes and mail are out of scope. Evidence: `tests/karma-rank.test.ts`, after `TestComputeRankCommon` (`tests/test_karma_tracking.py`). |
| `_recompute_rank_bulk` | `306-362` | `planRankRecomputeBulk` | **Ported**: the rank-by-rank searches as in-memory filters with Odoo's NULL matching, grouped writes and notify list. Odoo's quirk that a fresh user above the top rank is removed by the "nothing to do" domain is reproduced and tested. Evidence: `tests/karma-rank.test.ts`. |
| `_get_next_rank` | `365-376` | `getNextRank` | **Ported**. Evidence: `tests/karma-rank.test.ts`, after `test_get_next_rank`. |
| `get_gamification_redirection_data` | `378-385` | none | **Out of scope**: mail hook. |
| `action_karma_report` | `387-400` | `karmaReportAction` | **Ported** as the action values. Evidence: `tests/actions.test.ts`. |

### Wizards

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `gamification.badge.user.wizard` fields | `wizard/grant_badge.py:9-14` | none | **Out of scope**: transient storage. |
| `action_grant_badge` | `wizard/grant_badge.py:16-32` | `badgeWizardSelfGrantError`, `badgeWizardCreateValues` | **Ported** for the self-grant refusal and the created values; the create and send are out of scope. Evidence: `tests/badge.test.ts`, after `test_grant_badge`. |
| `gamification.goal.wizard` fields | `wizard/update_goal.py:9-13` | none | **Out of scope**: transient storage. |
| `action_update_current` | `wizard/update_goal.py:15-24` | none | **Out of scope**: ORM write and goal update; the updated values are decided by `goalWriteValues`. |

### Data, views, security and mail

| Odoo 20 element | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| Badge, challenge, rank and tracking data | `data/*.xml` | none | **Out of scope**: records and demo data. |
| Crons and mail templates | `data/ir_cron_data.xml`, `data/mail_template_data.xml` | none | **Out of scope**: cron and mail wiring. |
| Views, menus and security | `views/*.xml`, `security/ir.access.csv` | none | **Out of scope**: UI and access rules. |

## Unknown

- No differential run against a live Odoo: expected values come from the
  source and the Odoo tests named above.
- The exact order of `unique_owner_ids` and of the goals created by
  `_generate_goals_from_challenge` is not part of Odoo's contract (read group
  and Python set order); the port is deterministic instead.
- Ties in the karma position SQL have no tie-breaker; the port keeps the
  domain order for ties and does not claim Odoo's.
- The bulk rank plan reproduces a quirk: a fresh user above the highest rank
  is excluded by the "nothing to do" domain and stays unranked, while the
  per-user loop ranks them. This was traced from the source, not observed in a
  running Odoo.
- `ast.literal_eval` user domains and `safe_eval` compute code / domains are
  not ported (Python evaluation).
- Date comparisons are string comparisons of ISO dates; Odoo Date fields are
  stored as date strings and many2one/date domains are compared after
  conversion, which the port models by comparing the date part.

## Intentional differences

- Records are plain objects with numeric ids, not recordsets; a many2one is
  its id or `false` for NULL.
- Translated `UserError`/chatter texts become descriptors; the caller renders
  them.
- `own_goal_id` is `false` instead of Odoo's accidental `(False,)` tuple.
- `normalizeTrackingValues` defaults an unknown user to karma 0 where Odoo
  raises `KeyError`.
- `nextReportDate` takes a set last report date; Odoo would raise a
  `TypeError` adding a timedelta to `False` (the field defaults to today).
- CPython `round` is reproduced exactly on the binary double and checked
  against CPython 3.12 values.
