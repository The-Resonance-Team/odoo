# HR gamification

## Scope

Odoo 20 `hr_gamification` extends `gamification` and `hr` so badges are
granted to employees: it adds an employee to `gamification.badge.user`, an
employee column to the badge wizard, employee badge/goal computes, granted
employee counters and two web-client patches (the messaging menu and the
employee form). This slice ports the pure behavior into
`packages/addon-hr-gamification`: one root entry point,
`packages/addon-hr-gamification/index.ts`, with `lib/` private and tests
importing only that root file.

The package imports no other addon, so it sits in tier 1 (the lowest tier) of
`.dependency-cruiser.cjs`. Its Odoo dependencies (`gamification`, which is not
ported, and `hr`) are not package imports here: the ORM values the methods read
are inputs.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr_gamification/`). Line numbers are that checkout's.

"Ported" means the pure decision is in `addon-hr-gamification` and
unit-tested; it does not mean the ORM wiring, SQL, access rules, mail
delivery, views or DML around it are ported. Storage-backed behavior is listed
under Gaps.

## Method mapping

### `models/gamification.py` - `gamification.badge.user`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `employee_id` field | `12` | none | **Gap**: stored Many2one with an index; schema storage. |
| `has_edit_delete_access` field | `13` | `computeHasEditDeleteAccess` | **Ported, verified** for the value decision; the non-stored Boolean declaration is storage. |
| `_check_employee_related_user` | `15-20` | `checkEmployeeRelatedUser`, `getAllowedUserEmployeeIds` | **Ported, verified** for the message and the company-filtered membership. The `allowed_company_ids` context, `employee_ids` lookup and `ValidationError` raise are the caller's. |
| `_compute_has_edit_delete_access` | `22-25` | `computeHasEditDeleteAccess` | **Ported, verified** against the three access cases of `test_update_badge` and `test_delete_badge`; the `has_group` lookup is an input. |
| `action_open_badge` | `27-38` | `buildOpenBadgeAction` | **Ported, verified** for the returned dictionary; `ensure_one` and the view xmlid lookup are the caller's. |
| `_notify_get_recipients_groups` | `40-56` | `applyBadgeRecipientGroups`, `getBadgeEmployeeFormUrl` | **Ported, verified** for the user-group button decision and URL; building the base groups, translations and mail delivery are the caller's. |

### `models/gamification.py` - `gamification.badge`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `granted_employees_count` field | `62` | none | **Gap**: computed Integer declaration (non-stored); the compute itself is ported. |
| `_compute_granted_employees_count` | `64-73` | `computeGrantedEmployeesCount` | **Ported, verified** for the per-badge count and the missing/new zero; the read group is an input. |
| `get_granted_employees` | `75-83` | `collectOwnerEmployeeIds`, `buildGrantedEmployeesAction` | **Ported, verified** for the mapped employee union and the action dictionary; mapping the recordset and executing the action are the caller's. |

### `models/hr_employee.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `goal_ids` field | `9-10` | none | **Gap**: computed One2many declaration with a group; its domain is ported. |
| `badge_ids`, `has_badges`, `direct_badge_ids` fields | `11-19` | none | **Gap**: computed/stored field declarations; the compute decision is ported. |
| `_compute_employee_goals` | `21-27` | `getEmployeeGoalDomain` | **Ported, verified** for the domain, including an empty user as `False`; the search is the caller's. |
| `_compute_employee_badges` | `29-38` | `getEmployeeBadgeDomain`, `computeEmployeeBadges` | **Ported, verified** for the domain and the `has_badges`/`badge_ids` values; the search and assignment are the caller's. |

### `models/hr_employee_public.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `badge_ids`, `has_badges` fields | `7-8` | none | **Gap**: computed One2many/Boolean declarations. |
| `_compute_has_badges` | `10-11` | `computeEmployeeBadges` | **Ported, verified** through the shared boolean. The value is copied from `hr.employee` with hr's `_compute_from_employee`; that copy is the caller's. |
| `_compute_badge_ids` | `13-14` | `computeEmployeeBadges` | **Ported, verified** through the shared ids. The `_compute_from_employee` copy is the caller's. |

### `models/res_users.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `goal_ids`, `badge_ids` fields | `10-11` | none | **Gap**: stored One2many fields (storage). |

### `wizard/gamification_badge_user_wizard.py`

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `employee_id` field | `11` | none | **Gap**: stored Many2one. |
| `user_id` field | `12-13` | `computeWizardUserId` | **Ported, verified** for the computed value; `store`, `readonly` and `compute_sudo` are ORM attributes. |
| `action_grant_badge` | `15-27` | `checkBadgeGrantRecipient`, `buildBadgeGrantValues` | **Ported, verified** for the self-badge guard message and the create values; the `UserError` raise, `create` and `_send_badge` are the caller's. |
| `_compute_user_id` | `29-32` | `computeWizardUserId` | **Ported, verified**. |

### `static/src/messaging_menu_patch.js`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `onClickMessage` | `15-21` | `shouldOpenEmployeeBadgeView` | **Ported, verified** for the thread-model branch; the base call and services are the caller's. |
| `openEmployeeView` | `28-56` | `getEmployeeSearchDomain`, `EMPLOYEE_SEARCH_FIELDS`, `selectEmployeeId`, `buildEmployeeBadgeAction` | **Ported, verified** against `messaging_menu_patch.test.js` ("badge notification opens employee form") for the domain, the first employee and the action; the search, `doAction`, mark-as-read and close are the caller's. |

### `static/src/form_view.js`

| Odoo 20 method | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `setup`/`onMounted` | `9-28` | `getFormViewContextParams`, `shouldOpenBadgesTab`, `findBadgeToHighlight`, `getBadgeDomSelector`, `BADGES_TAB_NAME`, `BADGE_HIGHLIGHT_CLASSES`, `BADGE_HIGHLIGHT_LIFT_CLASS`, `BADGE_HIGHLIGHT_LIFT_DURATION_MS`, `BADGES_TAB_OPEN_DELAY_MS` | **Ported, verified** for the context unwrap, the tab guard, the badge match, the selector and the constants; DOM queries, clicks and timers are the caller's. |

### `__init__.py` and data files

| Odoo 20 element | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `uninstall_hook` | `7-9` | none | **Gap**: reactivates an access rule (`env.ref` plus write). |
| Access rules | `security/ir.access.csv`, `security/gamification_security.xml` | none | **Gap**: ACLs and record rules; `computeHasEditDeleteAccess` documents the same split. |
| Views, menus and actions | `views/*.xml`, `wizard/*_views.xml` | none | **Gap**: XML data. The action domains (`challenge_category = hr`) and contexts are view data; `getEmployeeGoalDomain` ports the Python side of the HR goal filter. |
| Assets and styles | `__manifest__.py:20-27`, `static/src/scss/hr_gamification.scss` | none | **Gap**: asset bundle and styles. |
| Translations | `i18n/` | none | **Gap**: translated strings; the port returns English source messages. |

## Verified

`packages/addon-hr-gamification/tests/` imports only the package entry point
(`@odoo/addon-hr-gamification`) and runs with `bun test` in the package: 51
tests across 6 files, all passing. Each test names the Odoo method and line range it covers.

- Access: the sender and an HR officer may edit/delete, another base user may
  not. Odoo cases: `test_update_badge` and `test_delete_badge`
  (`tests/test_gamification_current_badge.py:44-85`).
- Employee/user constraint: a user employee in an allowed company passes,
  another user's employee and an employee of a company outside the allowed
  companies are refused with Odoo's message, an empty employee passes, and
  the company filter keeps the employee order.
- Badge actions: the received-badge dialog dictionary and the granted
  employees action, with the English titles.
- Notification groups: the user group gets the employee form button URL and
  title with an employee, hides the button without one, leaves other groups
  untouched, does not mutate the input and accepts a translated title.
- Granted counts and owner employees: read-group counts, missing and new
  badges at zero, `mapped` deduplication in first-occurrence order.
- Employee badges: the HR goal domain (with `False` for no user), the badge
  search domain and the `has_badges`/`badge_ids` values (a copied list).
- Wizard: the self-badge message, the create values and the employee user
  compute.
- Messaging menu: the badge thread branch (Odoo case "badge notification
  opens employee form"), the search domain and field, first-employee
  selection and the action dictionary.
- Form view: the `params`/context unwrap (an empty `params` object stays
  truthy), the tab guard on model and flag, first badge match, selector and
  constants.

Expected values are transcribed from the Odoo source and the named Odoo
tests; no differential run against a live Odoo is included.

## Gaps

- All models, tables, indexes and field declarations (`employee_id`,
  `granted_employees_count`, `goal_ids`, `badge_ids`, `has_badges`,
  `direct_badge_ids` on `hr.employee`, `badge_ids`/`has_badges` on
  `hr.employee.public`, `goal_ids`/`badge_ids` on `res.users`, the wizard
  `employee_id`/`user_id`) with their ORM attributes (`store`, `readonly`,
  `compute_sudo`, `groups`), plus the `hr.employee.public` SQL view.
- Access rules, record rules and the uninstall hook that reactivates
  `gamification.gamification_badge_user_access`.
- Views, menus, actions, the wizard views, assets and the SCSS file.
- Translations in `i18n/`.
- Mail notification group construction and delivery, `_send_badge`, and the
  base `gamification` addon (badge models, templates, access rules), which is
  not ported.
- ORM searches, read groups, `mapped`, recordset assignment, the
  `_compute_from_employee` copy, `has_group`, `get_base_url`, the web client
  services and all DML.
- The `hr.employee.public` computes have no logic beyond the shared helper:
  they copy the same-named fields from `hr.employee`.

## Unknown

- Exact translated messages (the port keeps the English source), including
  the `ValidationError` and `UserError` texts in other languages.
- ORM compute/store/`depends` wiring and recompute triggers, multi-record
  `ensure_one` behavior, and `self.create_uid.id` on a multi-record set in
  `_compute_has_edit_delete_access` (the port takes the per-record creator).
- `_read_group` ordering and SQL group semantics; the caller supplies the
  counts.
- Mail notification recipient group content from the base addons, and
  whether a pre-existing `button_access` key survives the no-employee branch
  (the port keeps it, as Odoo only overwrites `has_button_access`).
- Browser behavior of the patches: DOM structure of the employee form, the
  timing of the two timers and the messaging menu close.

## Intentional differences

- Odoo `False` is represented per value: an empty many2one is `null`, but a
  domain value stays `false` (`employee_id = False`, `user_id = False`).
- Checks return Odoo's English message or `null` instead of raising
  `ValidationError`/`UserError`.
- Action dictionaries are plain objects; xmlids are ids passed by the caller.
- Recipient groups are plain tuples and the input is not mutated (Odoo
  mutates `group[2]` in place).
- `getEmployeeSearchDomain` keeps Odoo's scalar `in` value
  (`user.activeCompany.id`), not a list.
- `computeGrantedEmployeesCount` takes one origin id per badge (`null` for a
  new badge) and returns an aligned array instead of assigning fields.
- `collectOwnerEmployeeIds` models `mapped` as a first-occurrence union.
- JS timers and classes are constants; the DOM work is the caller's.

## Evidence

`odoo-old/addons/hr_gamification/` (`models/gamification.py`,
`models/hr_employee.py`, `models/hr_employee_public.py`, `models/res_users.py`,
`wizard/gamification_badge_user_wizard.py`, `static/src/*.js`,
`static/tests/messaging_menu_patch.test.js`, `tests/test_gamification_current_badge.py`,
`security/`, `views/`) and the tests under
`packages/addon-hr-gamification/tests/`.