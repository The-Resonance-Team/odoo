# Project mail plugin

## Scope

Odoo 20 `project_mail_plugin` is the auto-installed bridge between `project`
and `mail_plugin`. The whole Python side is one controller,
`controllers/mail_plugin.py` (192 lines): it overrides the mail plugin record
search, contact data and whitelists, and adds task and project create
endpoints. The addon has no models. The rest is manifest metadata, i18n PO
files and the `static/src/to_translate` XML term lists for the Gmail and
Outlook addins.

This slice adds the pure behavior in `packages/addon-project-mail-plugin`:
one root entry point, `packages/addon-project-mail-plugin/index.ts`, with
`lib/` private. Tests import only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-project-mail-plugin` sits in tier 5 because it imports
`CLOSED_TASK_STATES` from `addon-project` (tier 4). The manifest also depends
on `mail_plugin`; the repo has `addon-mail` (tier 2) but no `mail_plugin`
package, and the port imports nothing from it.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_mail_plugin/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure body is in `addon-project-mail-plugin` and
unit-tested; it does not mean the ORM wiring, HTTP route or access checks
around it are ported.

## Method mapping

### `MailPluginController` (`controllers/mail_plugin.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `search_records` | `18-25` | `shouldSearchAllProjects` | **Ported, verified** for the decision: an empty query on `project.project` redoes the search with no queries. Python truthiness is kept: `''`, `[]` and null are empty. `super().search_records` (access check, terms shorter than 3 filtered) and the route are out of scope. Evidence: `tests/search-records.test.ts`, 5 tests. |
| `_search_records` | `27-35` | `selectSearchRecordsHandler`, `buildTaskNameSearchDomain` | **Ported, verified** for the dispatch (project, task, parent) and the task domain `Domain.OR([('name', 'ilike', term)])`. The project branch is `buildProjectSearchDomain`; the parent branch is out of scope. Evidence: `tests/search-records.test.ts` and `tests/task-search.test.ts`. |
| `_search_and_format_projects` | `37-83` | `buildProjectSearchDomain`, `orderProjectsForSearch`, `formatProjectSearchRecord`, `buildProjectSearchResult` | **Ported, verified** for the domain (name OR, template filter, and the folded-stage filter for stage managers), the order (favorite, then responsible, then limit), the field list and the count. `has_group`, the SQL join/select, `browse` and `search_count` are the caller's. `stage_name` is null without the stage group. Evidence: `tests/project-search.test.ts`, 14 tests, including the Odoo `test_user_lang` expectation (`tests/test_controller.py:12-53`): one match, count 1, and the name passes through (the language context is the caller's). |
| `_search_and_format_tasks` | `85-99` | `buildTaskSearchResult`, `compareTasksByStateDesc`, `formatTask` | **Ported, verified** for `order='state DESC'`, the limit before the project access filter, the accessible-project filter, the formatting and the count (input length, like `search_count`). `search` and `_filtered_access` are the caller's. Evidence: `tests/task-search.test.ts`, 9 tests. |
| `_get_contact_data` | `101-127` | `buildContactTaskDomain`, `computeContactDataExtension` | **Ported, verified** for the early return without task create access, the no-partner branch (`tasks: []`, `task_count: 0`), the partner task domain excluding done and canceled, and `can_create_project`. `has_access`, the search and the parent contact values are the caller's. Evidence: `tests/contact-data.test.ts`, 6 tests. |
| `_mail_models_access_whitelist` | `129-135` | `extendMailModelsWhitelist` | **Ported, verified**: append `project.project` then `project.task` when each grants the access. The port returns a new list where Odoo mutates the parent's. `has_access` is the caller's. Evidence: `tests/access-whitelists.test.ts`, 3 tests. |
| `_translation_modules_whitelist` | `137-141` | `extendTranslationModulesWhitelist` | **Ported, verified**: add `project_mail_plugin` only when the user may create tasks. `has_access` and the webclient translation read are the caller's. Evidence: `tests/access-whitelists.test.ts`, 2 tests. |
| `task_create` | `143-179` | `checkTaskCreateAccess`, `computeTaskCreateSubject`, `buildTaskCreateValues`, `buildAttachmentValues`, `buildTaskCreateResult` | **Ported, verified** for the error order (project, then partner only with an id), the default subject `Task for <partner>`, the create values including `Command.link` as `[4, uid]`, the attachment dicts with the `attachment` name fallback, and the response fields. Out of scope: the route, `browse`/`exists`, `_search_or_create_partner`, `with_company`, the creates and `image_data_uri(avatar_128)`. Evidence: `tests/task-create.test.ts`, 11 tests. |
| `_format_task` | `181-187` | `formatTask` | **Ported, verified**: the four fields with Odoo key names. Evidence: `tests/task-search.test.ts`. |
| `project_create` | `189-192` | `formatProjectCreateResult` | **Ported, verified** for the response field list `{id, name}` only; the create is storage-backed and out of scope. Evidence: `tests/project-create.test.ts`, 1 test. |

### Manifest and static files

| Odoo 20 file | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `__manifest__.py` | `3-16` | none | **Out of scope**: metadata. The `project` and `mail_plugin` dependencies are represented by the tier order, not by an import. |
| `static/src/to_translate/translations_gmail.xml`, `translations_outlook.xml` | whole files | none | **Out of scope**: addin translation terms; translations stay with the caller. |
| `i18n/*.po`, `i18n/project_mail_plugin.pot` | whole files | none | **Out of scope**: translations. |

## Gaps

- HTTP routes and auth: the `search_records` override and the
  `/mail_plugin/task/create` and `/mail_plugin/project/create` endpoints,
  `auth='outlook'`, CORS and JSON-RPC. No route is ported.
- ORM reads and writes: project, task and partner search, `search_count`, the
  SQL join/order/limit, `_filtered_access`, `has_group`, `has_access`,
  `browse().exists()`, and the task, project and attachment creates.
- Partner search or creation (`_search_or_create_partner` from `mail_plugin`)
  and the company context `with_company(partner.company_id)`.
- The partner avatar: `image_data_uri(partner.avatar_128)`.
  `buildTaskCreateResult` takes the data URI as an input.
- Translations: `_('Task for %s')`, the i18n PO files and the to_translate XML
  files. A translated project name reaches the port as `project.name`.
- The `mail_plugin` parent controller behavior (partner search, translations
  preparation), which belongs to a `mail_plugin` port, not to this addon.
- No views, security files or data files exist in the addon, so none are
  ported.

## Unknown

- The SQL collation order for `state DESC` and for the project order. The port
  compares JavaScript strings; states are ASCII, but this is not verified
  against PostgreSQL.
- SQL ties are unordered; the port keeps the input order.
- The exact JSON-RPC serialization of the Odoo False values (`stage_name`,
  `partner_name`, `company_name`, `company_id`, `project_name`, `partner_id`);
  the port uses null.
- No differential run against a live Odoo. Odoo's only test
  (`test_user_lang`) covers HTTP, translations and the ORM search.

## Intentional differences

- Odoo False is null.
- Record ids are `bigint`; domains and values are plain readonly arrays.
- `Command.link` is the `[4, id]` tuple.
- The whitelist helpers return new arrays; Odoo appends to the parent's list.
- Ordering keeps the input order on ties; SQL does not define it.
- `partner_image` is an input, not computed from the avatar.

## Evidence

- `odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py`
- `odoo-old/addons/project_mail_plugin/tests/test_controller.py`
- `odoo-old/addons/mail_plugin/controllers/mail_plugin.py`
- `odoo-old/odoo/orm/domains.py` (`Domain.OR`, `Domain.AND`)
- `odoo-old/odoo/tools/image.py` (`image_data_uri`)
- The tests under `packages/addon-project-mail-plugin/tests/`