# Project HR skills

## Scope

Odoo 20 `project_hr_skills` (Project - Skills) adds the assignees' HR skills
to project tasks and to the task analysis report, and a skills filter to the
task search view. At the pin the addon has no Python behavior beyond three
related `One2many` field declarations: no computes, constraints, controllers,
JavaScript or tests. This slice adds the pure behavior in
`packages/addon-project-hr-skills`: one root entry point,
`packages/addon-project-hr-skills/index.ts`, with `lib/` private. Tests import
only that root file.

The addon tier order is declared in `.dependency-cruiser.cjs`:
`addon-project-hr-skills` sits in tier 5, above `addon-project` (tier 4) and
`addon-hr-skills` (tier 2), matching the `project_hr_skills` manifest
dependencies (`project`, `hr_skills`). The package declares no workspace
dependency: the port takes plain values, so the tier order, not an import,
represents the Odoo dependency.

Out of scope: views, security, i18n, assets and ORM storage/DML.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/project_hr_skills/` unless stated otherwise). Line
numbers are that checkout's.

"Ported" means the pure part is in `addon-project-hr-skills` and unit-tested;
it does not mean the ORM wiring is ported.

## Method mapping

### `project.task` (`models/project_task.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `user_skill_ids = fields.One2many('hr.employee.skill', related='user_ids.employee_skill_ids')` | `9` | `PROJECT_TASK_USER_SKILL_FIELD`, `relatedSkillPath`, `readRelatedOneToManyIds` | **Ported, verified** for the field descriptor, the path split and the related read: Odoo slices every intermediate relational value to its first record (`value[name][:1]`, `odoo/orm/fields.py:759-762`), so the value is the first assignee's employee skills, the m2m being read in `res.users` order (`_order = 'name, login'`, `odoo/addons/base/models/res_users.py:177`; m2m read orders by the comodel order, `odoo/orm/fields_relational.py:1436`) and with `active_test=False` (`:1429`), deduplicated like a one2many read. **Gap**: the ORM field, its cache and the nested `res.users.employee_skill_ids` resolution. Evidence: `tests/skill-fields.test.ts`, `tests/related-values.test.ts`. |

### `res.users` (`models/res_users.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `employee_skill_ids = fields.One2many(related='employee_id.employee_skill_ids')` | `7` | `RES_USERS_EMPLOYEE_SKILL_FIELD`, `relatedSkillPath`, `readRelatedOneToManyIds` | **Ported, verified** for the field descriptor and the related read: no comodel is written, so the last related field's comodel is copied (`_related_comodel_name`, `odoo/orm/fields_relational.py:118`, applied at `odoo/orm/fields.py:700-704`), which is `hr.employee.skill`; the path is `employee_id.employee_skill_ids`, and the many2one `employee_id` slice keeps its only record. **Gap**: the ORM field and the employee skill read. Evidence: `tests/skill-fields.test.ts`, `tests/related-values.test.ts`. |

### `report.project.task.user` (`report/report_project_task_user.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `user_skill_ids = fields.One2many('hr.employee.skill', related='user_ids.employee_skill_ids', string='Skills')` | `9` | `REPORT_PROJECT_TASK_USER_SKILL_FIELD`, `relatedSkillPath`, `readRelatedOneToManyIds` | **Ported, verified** for the field descriptor (including `string='Skills'`) and the same first-assignee read as `project.task`; the report's `user_ids` is the same `project_task_user_rel` m2m (`addons/project/report/project_report.py:16`). **Gap**: the ORM field and the report SQL view. Evidence: `tests/skill-fields.test.ts`, `tests/related-values.test.ts`. |

### Views

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `view_task_search_form_project_fsm_base_inherit` skills filter | `views/project_task_views.xml:3-12` (field at `9`) | `searchTaskUserSkillDomain`, `TASK_USER_SKILL_SEARCH_FIELD`, `TASK_USER_SKILL_SEARCH_LABEL` | **Ported, verified** for the `filter_domain`: `['|', ('user_ids', '=', False), ('user_skill_ids', 'ilike', self)]` is the union of the unassigned branch and the case-insensitive skill match. **Gap**: the inherited view, the `stage_id` anchor, the field label in the UI and the empty-input handling (the function returns the domain for any value; the view decides when to apply it). Evidence: `tests/skill-search.test.ts`. |
| `view_task_project_user_search_inherit_hr_skills` | `report/project_report_views.xml:3-10` | none | **Gap**: an inherited view that replaces (removes) the base report search field; there is no pure decision to port. |

### Manifest, data and translations

| Odoo 20 item | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| manifest | `__manifest__.py:3-18` | none | **Gap**: `depends ['project', 'hr_skills']`, `auto_install True`, `data` views, `license LGPL-3`. The tier order represents the dependencies; auto-install is deployment behavior. |
| `i18n/` | `i18n/` | none | **Gap**: translations. |

## Gaps

- ORM storage and related-field plumbing for the three fields: the rewrite schema has no such columns, and the related read is served only as a pure value slice.
- Nested related resolution (`res.users.employee_skill_ids` inside `project.task.user_skill_ids`), the m2m record order and the active-record filter.
- The two inherited views, their anchors and all UI behavior.
- Manifest auto-install, access rules (the addon declares none), translations and assets.
- There is no Odoo test at the pin (`addons/project_hr_skills/tests/` is absent), so every expected value is transcribed from the source or from the ORM implementation.

## Verified versus unknown

**Verified** by `packages/addon-project-hr-skills/tests/` (19 tests across
three files): the three field descriptors (model, name, type, comodel, related
path and label), the extension list order, the path split for both
multi-segment paths and a single-segment path; the related one2many read
(first record only, later records ignored, no record, empty first record,
dedupe order and input immutability); the search domain (union shape,
unassigned branch, `ilike` skill branch, value pass-through including empty
text, fresh arrays per call) and the search field name and label. No
differential run against a live Odoo is included.

**Unknown**:

- The stored or cached value of the three related fields and their recompute
  triggers.
- The effective recordset order and access filtering of the `user_ids` and
  `employee_id` reads, multi-company behavior and the active-record filter.
- The rendered effect of the two inherited views, including whether the
  report search field is removed as the view says.
- The `auto_install` trigger and the access rights of the fields.

## Intentional differences

- Odoo's `False` is `false` inside a plain domain array, and recordsets are
  plain readonly arrays of `bigint` ids.
- The field descriptors are plain data instead of `fields.One2many` objects,
  and the related read is a function instead of ORM caching.

## Evidence

- `odoo-old/addons/project_hr_skills/models/project_task.py`,
  `models/res_users.py`, `report/report_project_task_user.py`
- `odoo-old/addons/project_hr_skills/views/project_task_views.xml`,
  `report/project_report_views.xml`
- `odoo-old/odoo/orm/fields.py` (`setup_related`, `_compute_related`)
- `odoo-old/odoo/orm/fields_relational.py` (m2m read, related comodel)
- `odoo-old/odoo/addons/base/models/res_users.py` (`_order`)
- The tests under `packages/addon-project-hr-skills/tests/`