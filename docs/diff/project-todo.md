# Project To-Do

## Scope

Odoo 20 `project_todo` (To-Do) is the private-task app on top of `project`:
a to-do is a `project.task` without a project, the systray activity group is
split into To-Do and Task, and the web client has its own form, list, kanban,
calendar and activity views plus the done checkmark, chatter and share target.

This slice adds the pure behavior in `packages/addon-project-todo`: one root
entry point, `packages/addon-project-todo/index.ts`, with `lib/` private.
Tests import only that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-project-todo` sits in tier 5, above
`addon-project` (tier 4), matching the `project_todo` manifest dependency
(`project`). The package declares no workspace dependency: the port takes
plain values, so the tier order, not an import, represents the Odoo dependency.

Out of scope: views and menus, security and record rules, i18n, static assets,
QWeb templates, tours, controllers, the post-init hook, and ORM/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_todo/` unless stated otherwise). Line numbers
are that checkout's.

"Ported" means the pure decision is in `addon-project-todo` and unit-tested;
it does not mean the ORM wiring, the web components or the UI are ported.

## Method mapping

### `project.task` (`models/project_task.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `create` | `12-22` | `computeTodoTaskName` | **Ported, verified** for the naming decision: only a value without name, project and parent is named (`:14`); a description gives its first plain-text line with every `*` removed, cut to 97 code points plus `...` when longer than 100 (`:17-19`); no description gives the untitled label (`:21`). Gaps: `html2plaintext` stays with the caller (the port takes the plain text), as do the create and the name write. Evidence: `tests/task-todo.test.ts`, 6 tests. |
| `action_convert_to_task` | `24-32` | `buildConvertToTaskAction`, `computeConvertedTaskCompanyId` | **Ported, verified**: the form window action on the task (`:27-32`) and the company value taken from the project (`:26`, none without a project). Gaps: `ensure_one`, the company write and the view rendering. Evidence: `tests/task-todo.test.ts`, 2 tests. |
| `get_todo_views_id` | `34-48` | `TODO_MAIN_VIEWS`, `resolveTodoViewIds` | **Ported, verified** as the ordered five view xmlids and types (`:42-48`) and their `(id, type)` projection with an xmlid resolver. Gap: the `ir.model.data` resolution. Evidence: `tests/task-todo.test.ts`, 2 tests. |
| `_notify_get_recipients_groups` | `50-58` | `applyTodoRecipientGroups` | **Ported, verified**: without a project the `portal` group's `has_button_access` becomes false (`:53-56`); with a project the groups are unchanged. Odoo mutates `group_data` in place; the port returns copies. Gap: the super groups and the mail notification pipeline. Evidence: `tests/task-todo.test.ts`, 4 tests. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_get_activity_groups` | `10-54` | `splitTodoActivities`, `describeTodoActivityGroup` | **Ported, verified** for the project_todo override: find and remove the one `project.task` group (`:21-24`), divide its activities by `bool(task.project_id)` keeping activity order (`:26-34`), append no empty bucket (`:36`, `:46`), and the To-Do rename/flag/icon/domain (`:37-44`) plus the Task domain (`:47-52`). Gaps: the base `_get_activity_groups`, the per-record most-urgent selection and `_format_activity_group` are `mail` base, not project_todo; the Odoo systray test count expectations are asserted with a local test fixture that reproduces only the count lines. Evidence: `tests/activity-groups.test.ts`, 11 tests, including the Odoo test port (overdue 1, today 1, planned 1, total 2 per group). |
| `_onboard_users_into_project` | `56-59` | `shouldGenerateOnboardingTodo` | **Ported, verified** as the truthiness decision: a recordset is truthy only when it has records, so the input is a record count (an empty JavaScript array would be truthy). Gaps: the super onboarding and the call to generate the todo. Evidence: `tests/onboarding.test.ts`, 1 test. |
| `_generate_onboarding_todo` | `61-80` | `computeOnboardingLang`, `buildOnboardingTodoValues` | **Ported, verified** for the language fallback (`:64`), skipping a user whose body renders empty (`:71-72`), the welcome title (`:73`) and the create values `user_ids`/`description`/`name` with no project (`:74-78`). Gaps: the QWeb render, translation, the superuser create and the mail context. Odoo case: `tests/test_todo_onboarding_for_users.py` asserts one onboarding task for internal users and none for portal/public; that user-type filtering is caller/storage, not in this function. Evidence: `tests/onboarding.test.ts`, 4 tests. |

### `mail.activity.todo.create` (`wizard/mail_activity_todo_create.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields (`summary`, `date_deadline`, `user_id`, `note`) | `10-13` | `MAIL_ACTIVITY_TODO_CREATE_FIELDS`, `computeTodoActivityDefaults` | **Ported, verified** as declarative metadata and the two dynamic defaults (context today and the current user). Gap: storage and the required/readonly enforcement. Evidence: `tests/todo-activity-wizard.test.ts`, 2 tests. |
| `create_todo_activity` | `15-38` | `computeTodoCreateValues`, `computeActivityCreateValues`, `buildTodoActivityNotification` | **Ported, verified** for the to-do values (`:16-21`), the activity values linking the to-do (`:22-29`) and the success notification action (`:31-38`). Gaps: both creates, the `ir.model` id, the default activity type and the Date-to-Datetime storage. Odoo case: `tests/test_mail_activity_todo_create.py` asserts the to-do and activity share summary, user and deadline date; the port asserts the same relations. Evidence: `tests/todo-activity-wizard.test.ts`, 4 tests. |

### JavaScript components (`static/src/components/`, `static/src/core/web/`)

| Odoo 20 file and member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `todo_chatter_panel.js` `setup`/`toggleChatter` and registration | `14-31` | `applyChatterPanelToggle`, `TODO_CHATTER_PANEL` | **Ported, verified** for the state mirror and the `d-none` visibility decision, plus the widget name and classes. Gaps: the DOM class mutation, `signal.ref` and the bus. Evidence: `tests/todo-chatter.test.ts`, 2 tests. |
| `todo_done_checkmark.js` props | `9-14` | `TODO_DONE_CHECKMARK_EXTRA_PROPS` | **Ported, verified** as the three extra props beyond the standard field props. |
| `todo_done_checkmark.js` `onMounted` | `22-25` | `computeTodoNotDoneState` | **Ported, verified**: a done value remembers `01_in_progress`, anything else remembers itself. |
| `todo_done_checkmark.js` `useEffect` | `26-30` | `computeTodoIsDone`, `shouldReloadTodoDoneState` | **Ported, verified**: done exactly for `1_done`, and a frozen state skips the reload. |
| `todo_done_checkmark.js` `onDoneToggled` | `53-63` | `computeTodoToggledValue`, `shouldUseStateSelectionUpdate` | **Ported, verified** for the next value and the card/list versus direct-update branch. Gaps: `super.updateRecord` and `record.update` are caller behavior. |
| `todo_done_checkmark.js` `extractProps` | `69-72` | `TODO_DONE_CHECKMARK_EXTRA_PROPS` | **Ported** as the `viewType` prop being part of the declared extras; the extraction itself is component plumbing. |
| `activity_menu_patch.js` `setup` command | `13-24` | `TODO_ACTIVITY_COMMAND` | **Ported, verified** as the command name, category, hotkey and global flag. |
| `activity_menu_patch.js` `createActivityTodo` | `27-38` | `buildTodoWizardCreateValues`, `buildTodoWizardDialog` | **Ported, verified** for the wizard create value (`user_id`) and the dialog descriptor (title, model, id, preventCreate, size). Gaps: the RPC and the dialog service. |
| `activity_menu_patch.js` `availableViews` | `40-45` | `selectAvailableViews`, `isTodoActivityGroup` | **Ported, verified**: a group flagged `is_todo` uses the loaded To-Do views, others the base views. |
| `activity_menu_patch.js` `onClickAction`/`openActivityGroup` | `55-67` | `shouldLoadTodoViews` | **Ported, verified** as the guard: To-Do groups load their views first. Gap: the `orm.call` and the base action. |

### JavaScript views (`static/src/views/`, `static/src/webclient/`)

| Odoo 20 file and member | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `todo_form_controller.js` `setup` | `22-28` | none | **Out of scope**: `user.hasGroup` and service hooks; `projectAccess` is a caller input to the menu filter. |
| `todo_form_controller.js` `getStaticActionMenuItems` | `33-43` | `TODO_HISTORY_ACTION` | **Ported, verified** as the added action key, sequence 50 and history icon; the label is translated by the caller. |
| `todo_form_controller.js` `actionMenuItems` | `45-69` | `filterTodoFormActionMenu`, `TODO_FORM_ACTION_KEYS` | **Ported, verified**: keep the five form keys, drop print, and append Convert to Task for a project user on a to-do without project. The input is not mutated. Gap: the action callbacks and the record action. Evidence: `tests/todo-menus.test.ts`, 5 tests. |
| `todo_form_controller.js` `openHistoryDialog` | `71-111` | `planTodoHistoryDialog`, `getTodoHistoryMetadata`, `hasTodoHistory`, `computeHistoryRestoreValues`, `TODO_HISTORY_FIELD` | **Ported, verified** for the description-only versioned field, the missing-metadata notification branch and the dialog descriptor. Gaps: the dialog service, the confirmation dialog texts and callbacks, and the record update. Evidence: `tests/todo-history.test.ts`, 7 tests. |
| `todo_form_control_panel.js` `setup`/`toggleChatter` | `9-39` | `isFromActivityView`, `shouldToggleChatterOnEffect`, `parseChatterOpenedStorage`, `shouldToggleChatterOnMount`, `computeChatterToggle` | **Ported, verified**: the effect opens on small screens when hidden, the mount opens when the last action stack entry is an activity view or the stored JSON is true, and a toggle flips the flag and persists only on a user event. Gaps: the router, the browser storage, the bus and the embedded panel state. Odoo case: `static/tests/todo_form_view.test.js` asserts the localStorage round trip; the port asserts the same values. Evidence: `tests/todo-chatter.test.ts`, 9 tests. |
| `todo_form_renderer.js` `toggleChatter`/`_canExpandHTMLField` | `5-18` | `computeSizeToExpandHtmlField`, `canExpandHtmlField`, `TODO_HTML_EXPAND_SIZES` | **Ported, verified**: the expand threshold is XXL (5) with the chatter and SM (1) without, and a field expands when its size reaches it. Gap: the renderer inheritance. |
| `todo_form_cog_menu.js` `_registryItems` | `4-6` | `TODO_FORM_COG_MENU_KEYS` | **Ported, verified** as an empty list. |
| `todo_list_controller.js` `actionMenuItems` | `4-12` | `filterTodoListActionMenu`, `TODO_LIST_ACTION_KEYS` | **Ported, verified**: keep export/archive/unarchive/duplicate/delete and drop print. Gap: `archiveEnabled = true` on the controller. Evidence: `tests/todo-menus.test.ts`, 2 tests. |
| `todo_share_target_item.js` metadata, `defaultState`, `context` | `6-26` | `TODO_SHARE_TARGET`, `computeTodoShareTargetState`, `computeTodoShareTargetContext` | **Ported, verified**: the To-Do name and sequence 6, the forced `default_project_id: false` over the parent state, and the To-Do form view reference merged into the parent context. `updateProjects` (`:18`) is an empty override: no project update happens, so there is no decision to port. Gap: the registry entry and the share target component. Evidence: `tests/todo-share-target.test.ts`, 5 tests. |
| `todo_activity_wizard_controller.js` | `4-12` | none | **Out of scope**: DOM focus of the first input. |
| `todo_conversion_form_controller.js` | `4-18` | none | **Out of scope**: DOM focus of the first conversion input. |
| `todo_form_view.js`, `todo_list_view.js`, `todo_activity_wizard_view.js`, `todo_conversion_form_view.js` | `5-14`, `6-12`, `5-10`, `5-10` | none | **Out of scope**: component registration and view inheritance. |

### Data, views, security and hooks

| Odoo 20 file | Rewrite entry point | Status and evidence |
| --- | --- | --- |
| `views/project_task_views.xml` (kanban, list, form, quick create, conversion, calendar, activity, search, actions) | none | **Out of scope**: XML views, window actions and view links. The pure view list is `TODO_MAIN_VIEWS`, the menu keys are the action filters, and the quick create view is a gap (below). |
| `views/project_todo_menus.xml` | none | **Out of scope**: menu record and group. |
| `wizard/mail_activity_todo_create.xml` | none | **Out of scope**: wizard form view. |
| `data/todo_template.xml` | `buildOnboardingTodoValues` (`renderBody` input) | **Partially ported**: the onboarding body is QWeb data; rendering stays with the caller and the pure create values are ported. |
| `data/digest_data.xml` | none | **Out of scope**: digest tip data. |
| `security/ir.access.csv` | none | **Out of scope**: access controls; see the access-rights gap. |
| `i18n/*` | none | **Out of scope**: translations; labels are caller inputs. |
| `__init__.py` `_todo_post_init` | `buildOnboardingTodoValues` | **Partially ported**: the post-init searches non-shared users and generates their todo; the search is caller/storage, the create values are ported. |

## Gaps

- **Storage and ORM**: `project.task` project/personal-stage fields, the `mail.activity.todo.create` transient model, computes, defaults, ACLs and record rules. The Prisma schema is the storage map; it is not behavior.
- **Access rights**: `tests/test_access_rights.py`, `test_project_tags.py` and `test_project_task_type.py` assert `AccessError` outcomes from the module ACLs and rules. Authorization is not a pure helper and stays with the authorization layer.
- **Mail notification button**: `tests/test_todo_mail_features.py` asserts the "View Task" button in the portal and internal emails. Only the `has_button_access` decision on the portal group is ported; the mail rendering and delivery are `mail`'s.
- **Quick create**: `tests/test_todo_quick_create.py` asserts the `display_name` expression parsing (#tags, @users, ! priority), current-user assignment and tag creation. That parsing is `project.task._inverse_display_name` (`addons/project/models/project_task.py:792-846`), not project_todo; the project_todo part is the quick create view. The ported create naming is bypassed because `project` sets `name` from `display_name` first (`:1222-1223`).
- **Base activity formatter**: `_divide_activities_in_groups` (per-record most urgent activity) and `_format_activity_group` (ids, name, icon, view type and counts) are `mail` base. The Odoo test's count expectations are asserted with a local test fixture that reproduces only the count lines.
- **HTML conversion**: `html2plaintext` is an Odoo tool, not project_todo; the naming port takes the converted text.
- **UI**: the static view tests and tours (focus, calendar quick create, chatter DOM, widgets, convert flow, history flow) need the web client and are not ported. `todo_form_view.test.js` also asserts the localStorage round trip, which is asserted purely here.
- **Translations**: every user-facing label is a caller input.

## Verified versus unknown

**Verified** by `packages/addon-project-todo/tests/` (85 tests across 10 files):
the to-do naming decision including code-point truncation, the convert action and company, the view list and resolution, the portal recipient group, the activity split with the Odoo systray test counts, the To-Do/Task group descriptors and the base count lines, the onboarding language fallback, body skip and create values, the wizard field metadata, defaults, to-do/activity values and notification, the done checkmark state and toggle branch, the form and list action filters including the Convert to Task condition and non-mutation, the chatter effect/mount/persistence and HTML expand decisions, the history metadata decision and restore values, and the share target state and context. Expected values are transcribed from the Odoo source; the systray, wizard, onboarding and form-view cases follow the cited Odoo tests. No differential run against a live Odoo is included.

**Unknown**:

- ORM compute/store/depends wiring, defaults, cache invalidation and multi-record recordsets.
- The web component lifecycle, DOM focus, services and event bus.
- The `mail` base activity grouping, the per-record most-urgent selection and the exact systray count contract.
- Access rules, record rules and `has_group` decisions.
- The quick create parsing in `project` and its user/tag lookups.
- QWeb rendering and translation output.
- Whether the stored chatter JSON can hold an invalid value (the port throws like `JSON.parse`).

## Intentional differences

- Odoo's `False` is `null`, and recordsets are plain readonly values keyed by `bigint` ids.
- Odoo mutates its inputs (`vals`, `group_data`, `menuItems`); the port returns copies.
- Python `len()` counts code points: the truncation uses `Array.from` instead of `String.length`.
- Recordset truthiness is modelled by a record count, since an empty JavaScript array is truthy.
- `splitTodoActivities` skips an activity id missing from the input; Odoo's browse would always find it.
- Labels, dates "today", activity states and xmlid ids are caller inputs.

## Evidence

- `odoo-old/addons/project_todo/models/project_task.py`, `models/res_users.py`, `wizard/mail_activity_todo_create.py`
- `odoo-old/addons/project_todo/static/src/**` and `static/tests/**`
- `odoo-old/addons/project_todo/tests/**`
- `odoo-old/addons/mail/models/res_users.py` (`_divide_activities_in_groups`, `_format_activity_group`)
- `odoo-old/addons/project/models/project_task.py` (`_inverse_display_name`)
- The tests under `packages/addon-project-todo/tests/`
