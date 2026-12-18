# Project master data

## Scope

Odoo 20 `project.project`, `project.project.stage` and `project.tags`
provide the project master data: task counters, the favorite flag, milestone
selection and progress, company propagation with allowed team members and the
working-time fallback, small status/rating/collaborator computes, feature
groups, stage selection and tag ordering.

The rewrite's storage already exists (`packages/pkg-db/prisma/models/project/project.prisma`
and `sidecars.prisma`). Storage is not behavior. This slice adds the pure
behavior in `packages/addon-project`: one root entry point,
`packages/addon-project/index.ts`, with `lib/` private. Tests import only that
root file. The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-project` sits in tier 4 with `addon-sale` and `addon-purchase`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. The ticket names `addons/project/models/project_project.py`
(1441 lines), `project_project_stage.py` (78 lines) and `project_tags.py`
(119 lines). Task state constants come from `project_task.py`
(`CLOSED_STATES` :83-86, `OPEN_STATES` :434-436) and milestone deadline
computes from `project_milestone.py` (:38-52).

"Ported" means the pure body is in `addon-project` and unit-tested; it does
not mean the ORM wiring is ported. Access URLs, Google maps, mail/chatter,
portal and ORM/DML are out of scope per the ticket.

## Method mapping

### `project.project` (`project_project.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `__compute_task_count` | `38-49` | `computeTaskCount` | **Ported**, verified for active tasks, template descendants excluded, archived tasks excluded for an active project and included when every project is archived (`active_test=any(project.active ...)`, :44), zero default and foreign project ids. The `ValueError` guard over `self._fields` is ORM introspection and is not ported. |
| `_compute_task_count` | `50-51` | `computeTaskCount` | **Ported**. |
| `_compute_open_task_count` | `53-57` | `computeOpenTaskCount` | **Ported**, verified with `OPEN_STATES`. |
| `_compute_closed_task_count` | `59-62` | `computeClosedTaskCount` | **Ported**, verified with `CLOSED_STATES`. |
| `OPEN_STATES` (`project_task.py`) | `434-436` | `getOpenTaskStates` | **Ported**: the set difference; Python set order is not meaningful and the port keeps input order. |
| `_default_stage_id` | `65-67` | `selectStageForCompany` (create/write part) | **Partially ported**: the first-stage search is ORM; the create/write stage selection is pure and verified. |
| `_default_type_ids` | `69-79` | none | **Out of scope**: translated labels and `Command.create` values. |
| `_search_is_favorite` | `81-84` | `searchIsFavorite` | **Ported**, verified for `in` and `NotImplemented` (null) on other operators. |
| `_compute_is_favorite` | `86-89` | `computeIsFavorite` | **Ported**. |
| `_compute_sql_is_favorite` | `91-96` | none | **Out of scope**: SQL. |
| `_set_favorite_user_ids` | `97-101` | `setFavoriteUserIds` | **Ported**: link is idempotent, unlink removes. `sudo()` stays in the caller. |
| `_search_collaborator_ids` | `227-246` | none | **Out of scope**: search/SQL and access bypass. |
| `_onchange_company_id` | `248-258` | `computeCompanyOnchange` | **Ported for the decision**, verified for stage reset and manager clearing; the stage search stays in the caller. |
| `_compute_next_milestone_info` | `260-271` | `computeNextMilestoneInfo` | **Ported**, verified for the three statuses and no milestone. |
| `_compute_google_map_iframe` | `273-286` | none | **Out of scope**: ticket excludes Google maps. |
| `_compute_next_milestone_id` | `288-323` | `computeNextMilestoneSelection` | **Ported**, verified against `test_project_milestone.py:42-50` and `:356-379`, plus the break at :313, an exceeded milestone whose tasks are all done, reached milestones and archived tasks. `_read_group` is an input. |
| `_compute_access_url` | `325-329` | none | **Out of scope**: ticket excludes access URLs. |
| `_compute_company_id` | `331-338` | `computeCompanyId` | **Ported**, verified for account company, partner fallback, kept company and no proposal. |
| `_compute_allowed_internal_user_ids` | `340-349` | `computeAllowedInternalUserIds` | **Ported**, verified for company filtering, no company, manager added for followers/invited users, not for portal, and no duplicate. `company_ids._origin` is an input. |
| `_compute_resource_calendar_id` | `351-354` | `computeResourceCalendarId` | **Ported**, verified for company calendar, fallback with no company, fallback with a company without calendar and no calendar at all. |
| `_inverse_company_id` | `355-376` | `checkProjectCompanyConsistency`, `computeAccountCompanyId` | **Partially ported**: both checks and the account company decision are pure and verified; the ORM writes and translated `UserError` are not ported. |
| `_compute_last_update_status` | `378-381` | `computeLastUpdateStatus` | **Ported**. |
| `_compute_last_update_color` | `383-386` | `computeLastUpdateColor` | **Ported** with `STATUS_COLOR` (`project_update.py:9-18`). |
| `_compute_milestone_count` | `388-393` | `computeMilestoneCounts` | **Ported**. |
| `_compute_milestone_reached_count` | `395-405` | `computeMilestoneCounts` | **Ported**, including integer floor progress and the zero case. |
| `_compute_is_milestone_exceeded` | `407-417` | `computeIsMilestoneExceeded` | **Ported**, verified for `allow_milestones`, reached milestones and NULL deadlines. |
| `_compute_currency_id` | `419-423` | `computeCurrencyId` | **Ported**. |
| `_compute_sql_currency_id` | `424-426` | none | **Out of scope**: SQL. |
| `_search_is_milestone_exceeded` | `428-441` | none | **Out of scope**: SQL search. |
| `_compute_collaborator_count` | `443-453` | `computeCollaboratorCount` | **Ported**, verified for portal/invited-user filtering. |
| `_compute_access_instruction_message` | `455-465` | `computeAccessInstructionMessage` | **Ported** as the English literals; translations are unknown. |
| `_compute_total_update_ids` | `467-477` | `computeUpdateCounts` | **Ported**. |
| `_compute_show_ratings` | `479-488` | `computeShowRatings` | **Ported**, verified for an active and an inactive task type. |
| `_inverse_allow_task_dependencies` | `490-522` | `computeProjectGroupChange` (group decision) | **Partially ported**: the group decision is pure; task-state resets and mail-subtype writes are DML and out of scope. |
| `_inverse_allow_milestones` | `524-525` | `computeProjectGroupChange` | **Partially ported**, same split. |
| `_inverse_allow_recurring_tasks` | `527-529` | `computeProjectGroupChange` | **Partially ported**, same split. |
| `_map_tasks_default_values` | `531-538` | `mapTasksDefaultValues` | **Ported**. |
| `map_tasks` | `540-556` | none | **Out of scope**: copy and DML. |
| `copy_data` | `558-578` | none | **Out of scope**: copy machinery and translated name marking. |
| `copy` | `580-605` | none | **Out of scope**: copy, mail followers and DML. |
| `_copy_shared_embedded_actions` | `607-626` | none | **Out of scope**: embedded-action copy. |
| `_copy_embedded_actions_config` | `628-665` | none | **Out of scope**: user-settings copy. |
| `_get_rotting_depends_fields`, `_get_rotting_domain` | `667-675` | none | **Out of scope**: mail tracking duration mixin. |
| `create` | `677-719` | `selectStageForCompany` (stage part) | **Partially ported**: the stage choice is pure and verified; collaborators, favorites and DML are out. |
| `write` | `721-825` | `normalizeProjectDateWrites`; `selectStageForCompany` | **Partially ported**: the date pair normalization (:764-777) and the stage choice (:735-742) are pure and verified; the remaining writes, collaborator creation and notifications are DML and out. |
| `unlink` | `826-841` | none | **Out of scope**: DML and analytic-account cleanup. |
| `_check_project_group_at_removal` | `843-847` | `computeProjectGroupChange` | **Partially ported**: the decision is pure; the `ondelete` check and group writes are out. |
| `message_subscribe`, `message_unsubscribe` | `848-870` | none | **Out of scope**: mail/chatter. |
| `_alias_get_creation_values` | `872-879` | none | **Out of scope**: mail alias. |
| `_ensure_stage_has_same_company` | `881-893` | `checkProjectStageCompany` | **Ported** as a descriptor instead of the two translated `UserError` messages, verified against `test_project_stage_multicompany.py`. |
| `get_template_tasks` | `895-906` | none | **Out of scope**: `search_read`. |
| `_check_project_group_with_field` | `908-933` | `computeProjectGroupChange` | **Ported for the decision**, verified on all four combinations; group and user writes stay in the caller. |
| `_get_project_features_mapping` | `935-941` | `PROJECT_FEATURES_MAPPING` | **Ported** as a constant. |
| `check_features_enabled` | `943-959` | `computeFeaturesEnabled` | **Ported**, verified for no project user group, all features and an updated subset; `has_group` is an input. |
| `_track_template_parameters`, `_track_log_get_default_subtype`, `_mail_get_message_subtypes`, `_notify_get_recipients_groups` | `961-1000` | none | **Out of scope**: mail/chatter. |
| UI/action methods | `1002-1128` | none | **Out of scope**: window actions, context building and client actions. |
| `toggle_favorite` | `1051-1061` | `toggleFavorite` | **Ported**, verified for mixed projects and toggling twice. |
| `get_last_update_or_default` | `1130-1140` | `computeLastUpdateStatus`, `computeLastUpdateColor` | **Partially ported**: status and color are pure and ported; the translated selection label is not. |
| `_get_hide_partner` | `1142-1144` | none | **Out of scope**: constant helper for the UI. |
| `_get_values_analytic_account_batch`, `_create_analytic_account` | `1146-1159` | none | **Out of scope**: DML and analytic plan lookup. |
| `_get_projects_to_make_billable_domain` | `1161-1163` | none | **Out of scope**: trivial domain for a billable flow not in this slice. |
| `_check_account_id`, `_get_plan_domain`, `_get_account_node_context` | `1165-1176` | none | **Out of scope**: analytic plan mixin and ORM context. |
| `_get_default_task_stage` | `1178-1188` | none | **Out of scope**: ORM search. |
| `_change_privacy_visibility` | `1190-1215` | none | **Out of scope**: mail subscribe, collaborator DML and access tokens. |
| `_check_project_sharing_access` | `1217-1223` | none | **Out of scope**: access rules. |
| `_add_collaborators`, `_get_new_collaborators`, `_add_followers` | `1225-1264` | none | **Out of scope**: collaborator DML and mail followers. |
| `_store_thread_fields` | `1266-1270` | none | **Out of scope**: discuss store. |
| `_compute_task_completion_percentage` | `1272-1274` | `computeTaskCompletionPercentage` | **Ported**, verified that no task gives 0 rather than a division by zero. |
| `_get_share_url`, `_portal_ensure_token`, `get_portal_url` | `1276-1288` | none | **Out of scope**: portal. |
| Template methods | `1290-1441` | none | **Out of scope**: copy, client actions, mail messages and DML. |

### `project.project.stage` (`project_project_stage.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `unlink_wizard` | `22-38` | none | **Out of scope**: wizard and window action. |
| `write` | `40-57` | `checkStageCompanyChange`, `selectProjectsByStage` | **Partially ported**: the company guard and the project selection are pure and verified; the search, translated error and archive write stay in the caller. |
| `action_unarchive` | `59-78` | `shouldOpenUnarchiveWizard` | **Partially ported**: the wizard condition is pure and verified; the wizard creation and window action are out. |

### `project.tags` (`project_tags.py`)

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_get_default_color` | `16-17` | none | **Out of scope**: random default (`randint(1, 11)`) is not a pure value. |
| `_get_project_tags_domain` | `30-32` | none | **Out of scope**: identity stub marked "Remove in master". |
| `formatted_read_group` | `34-39` | `restrictTagDomain` | **Partially ported**: the domain restriction is pure; `_read_group` stays in the caller. |
| `search_read` | `41-47` | `restrictTagDomain`, `arrangeTagListById` | **Partially ported**: domain restriction and reordering are pure and verified; the search is out. |
| `arrange_tag_list_by_id` | `49-66` | `arrangeTagListById` | **Ported**, verified for reordering, missing ids and an empty order. |
| `name_search` | `68-112` | `getRemainingTagSearchLimit`, `toTagNameSearchResult` | **Partially ported**: the completion limit and result mapping are pure and verified; the contextual SQL searches (`project_id`, `use_user_history`) are out. |
| `name_create` | `114-119` | `findExistingTagByName` | **Partially ported**: reuse of an existing tag is pure and verified with case-insensitive trimmed equality; the SQL `=ilike` search and creation are out. |

## Verified versus unknown

**Verified** by the project-master tests in `packages/addon-project/tests/`
(the package suite also covers later project waves): the listed pure cases
of task counting (including archived and template tasks), open/closed split,
favorite search/flag/set/toggle, milestone deadline flags, next-milestone
selection and progress, company propagation, allowed team members,
working-time and currency fallback, company/stage consistency checks,
onchange decisions, last-update status/color, task completion, update counts,
ratings, collaborator counts, access instruction messages, feature groups,
date-pair normalization, task-copy defaults, stage selection/archive/unarchive
decisions, and tag ordering/completion/name reuse.
Expected values are transcribed from the Odoo source; the Odoo test cases
cited in the tests are `test_project_subtasks.py:224-252`,
`test_task_templates.py:245-250`, `test_project_base.py:28,207-260`,
`test_project_milestone.py:42-50,356-379`, `test_multicompany.py` and
`test_project_stage_multicompany.py`. No differential run against a live
Odoo is included in this slice.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record recordsets and their assignment order, context and
company-dependent values, `active_test` outside the modeled task counts and
milestone task rows, the exact SQL collation and `=ilike` behavior of tag
names, translated labels and messages, m2m read order, the random tag color,
Python set iteration order for open states, timezone-aware `context_today`
dates (today is an input), SQL NULL comparison beyond the modeled cases,
access rules, DML side effects, mail/chatter, portal, Google maps and UI
actions/endpoints.

Evidence: `odoo-old/addons/project/models/{project_project,project_project_stage,project_tags,project_task,project_milestone,project_update}.py`,
`odoo-old/addons/project/tests/{test_project_subtasks,test_task_templates,test_project_base,test_project_milestone,test_multicompany,test_project_stage_multicompany}.py`,
`packages/pkg-db/prisma/models/project/project.prisma` and the tests under
`packages/addon-project/tests/`.
