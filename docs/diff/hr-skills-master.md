# HR skills master data

## Scope

Odoo 20 `hr.skill.type`, `hr.skill`, `hr.skill.level`, `hr.job.skill` and
the skill extension of `hr.job` provide skills master data: skill type color,
order, display name, level count, content check, default-level onchange and
copy; skill sequence, order, display name and color; skill level order,
progress check, technical flag, default-level selection and exclusivity; job
skill linked field, defaults and display name; job current skills, search
domain, skill ids and command merge.

The rewrite's storage already exists
(`packages/pkg-db/prisma/models/hr_skills/hr_skills.prisma`): the
`HrSkillType`, `HrSkill`, `HrSkillLevel` and `HrJobSkill` tables plus the
`HrEmployeeSkill` and relation tables. Storage is not behavior. This slice
adds the pure behavior in `packages/addon-hr-skills`: one root entry point,
`packages/addon-hr-skills/index.ts`, with `lib/` private. Tests import only
that root file. The addon tier order is declared in
`.dependency-cruiser.cjs`: `addon-hr-skills` sits in tier 2 as a peer of
`addon-hr`, above `addon-base`/`addon-uom`/`addon-resource` (tier 1) and
below `addon-account`/`addon-hr-recruitment` (tier 3).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee` (`addons/hr_skills/models/` unless stated otherwise).

"Ported" means the pure body is in `addon-hr-skills` and unit-tested; it does
not mean the ORM wiring is ported.

## Method mapping

### `hr.skill.type` (`hr_skill_type.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order = "sequence, name"` | `12` | `compareSkillTypeOrder` | **Ported** as a comparator: ascending sequence with NULL last (PostgreSQL ASC), then name; ties keep the caller's order. Name comparison is code-unit order; the database collation is not reproduced. No Odoo test asserts the order; the data files list the intended order (`data/hr_skill_data.xml`: Languages 1, Soft Skills 2; `data/hr_skill_demo.xml`: Programming 3, IT 4, Marketing 5, Certifications 6). |
| `_get_default_color` (`color` default) | `14-15`, `22` | `computeSkillTypeDefaultColor` | **Ported** with the random draw as an input: `randint(1, 11)`, 11 values, both bounds included. |
| `active` default | `17` | `SKILL_TYPE_ACTIVE_DEFAULT` | **Ported** as a constant (true). |
| `sequence`, `name`, `skill_ids`, `skill_level_ids` fields | `18-21` | none | **Out of scope**: ORM fields; required/translated storage is not behavior. |
| `levels_count` compute | `23`, `44-52` | `computeLevelsCount` | **Ported**: the `_read_group` aggregate keyed by skill type id is an input; a type without a row counts 0. |
| `is_certification` | `24` | input of `computeSkillTypeDisplayName` | **Ported** as an input flag. |
| `_check_no_null_skill_or_skill_level` | `26-35` | `checkSkillTypeContent` | **Ported**: a type needs at least one skill and one level; the message lists every incorrect type name, newline separated. |
| `_compute_display_name` | `37-42` | `computeSkillTypeDisplayName` | **Ported**: a certification type appends the military medal (U+1F396) to its name. |
| `_onchange_skill_level_ids` | `54-61` | `planSkillTypeLevelOnchange` | **Ported**: the first level flagged `technical_is_new_default` wins, every other level is cleared, and the caller resets the technical flag. |
| `copy_data` | `63-72` | `planSkillTypeCopy` | **Ported**: the copy resets `color` to 0 and recreates skills as create commands carrying only their name. The command wrapping is the caller's. |

### `hr.skill` (`hr_skill.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order = "sequence, name"` | `10` | `compareSkillOrder` | **Ported** as a comparator: ascending sequence with NULL last, then name. No Odoo test asserts it. |
| `sequence` default | `13` | `SKILL_SEQUENCE_DEFAULT` | **Ported** as a constant (10). |
| `color` related `skill_type_id.color` | `15` | `computeSkillColor` | **Ported**: the type color passes through; a NULL type has no color. |
| `_compute_display_name` | `17-23` | `computeSkillDisplayName` | **Ported**: with `from_skill_dropdown` it is "name (type name)"; otherwise the base compute over `_rec_name = name` (`odoo/orm/models.py:1503-1519`) with `Char.convert_to_display_name` (`odoo/orm/fields.py:1220-1222`), which returns False for an empty value. |

### `hr.skill.level` (`hr_skill_level.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_order = "level_progress"` | `10` | `compareSkillLevelOrder` | **Ported** as a comparator: ascending progress with NULL last. No Odoo test asserts it. |
| `skill_type_id`, `name`, `level_progress`, `default_level` fields | `12-15` | none | **Out of scope**: ORM fields. `level_progress` and `default_level` have no default in Odoo (0 and false at the ORM level); the rewrite columns are nullable. |
| `_check_level_progress` | `23-26` | `checkLevelProgress` | **Ported**: `CHECK(level_progress BETWEEN 0 AND 100)`; a NULL passes, NaN is rejected. The Prisma model declares no CHECK, so only the ported check enforces this message. |
| `_compute_technical_is_new_default` | `30-31` | `computeTechnicalIsNewDefault` | **Ported**: always false. |
| `create` (default-level exclusivity) | `33-39` | `getDefaultLevelClearIds` | **Ported**: when a created level is default, the other levels of its type are cleared. Odoo cases: `tests/test_resource.py:28-49` (ten alternating defaults end with exactly one) and `tests/test_ui.py:36-43` with `static/tests/tours/skills_type_tours.js:41-83` (the tour ends with Intermediate as the only default). |
| `write` (default-level exclusivity) | `41-45` | `getDefaultLevelClearIds` | **Ported**: the same clearing applies when `default_level` is written true. |

### `hr.job.skill` (`hr_job_skill.py`) and the mixin defaults it inherits

The mixin (`hr_individual_skill_mixin.py`) is shared with other skill links.
Only the parts read by `hr.job.skill` are ported; the rest is out of scope.

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `_rec_name = "skill_id"` | `hr_job_skill.py:10` | `JOB_SKILL_REC_NAME` | **Ported** as a constant. |
| `_linked_field_name` | `hr_job_skill.py:19-20` | `JOB_SKILL_LINKED_FIELD` | **Ported** as the constant `'job_id'`. |
| `_can_edit_certification_validity_period` | `hr_job_skill.py:22-23` | `canEditCertificationValidityPeriod` | **Ported**: false for job skills, so the certification overlap constraint stays strict. |
| `_default_skill_type_id` | mixin `42-45` | `getDefaultSkillTypeId` | **Ported**: with the `certificate_skill` context the first certification type, else the first type in `_order`. The ORM search and limit are the caller's. The context is set by `views/hr_views.xml:128`. No Odoo test covers it. |
| `valid_from` default | mixin `56` | `computeValidFromDefault` | **Ported**: the context today. |
| `_compute_skill_id` | mixin `233-239` | `computeSkillId` | **Ported**: the first skill of the type, empty without a type or skills. |
| `_compute_skill_level_id` | mixin `241-247` | `computeSkillLevelId` (`lib/hr-skill-level.ts`) | **Ported**: the default level, else the first level in `_order`, empty without a skill or levels. No Odoo test asserts it; `data/hr_skill_data.xml` gives each type its default levels. |
| `_compute_display_name` | mixin `250-252` | `computeIndividualSkillDisplayName` | **Ported**: "skill: level". Odoo case: `tests/test_certification_activities.py:78` compares `job_skill_ids.display_name` with the activity summaries built in `hr_employee.py:76`. |
| overlap checks, `create`/`write`/`unlink` transformation, `_get_transformed_commands`, `_expire_individual_skills`, certification onchange | mixin `61-231`, `254-560` | none | **Out of scope**: ORM search/DML and recordset planning. |

### `hr.job` (`hr_job.py`)

| Odoo 20 method or field | Source | Rewrite entry point | Status |
| --- | --- | --- | --- |
| `job_skill_ids` domain `[("skill_type_id.active", "=", True)]` | `8-13` | `JOB_SKILL_TYPE_DOMAIN` | **Ported** as a plain domain constant. |
| `current_job_skill_ids`, `skill_ids` fields | `14-24` | inputs/outputs of the computes | **Out of scope**: ORM fields. |
| `_compute_current_job_skill_ids` | `26-32` | `computeCurrentJobSkillIds` | **Ported**: a skill is current when `valid_to` is unset or stops today or later; today is the caller's context today. No Odoo test covers it. |
| `_search_current_job_skill_ids` | `34-49` | `searchCurrentJobSkillDomain`, `currentJobSkillFilterDomain` | **Ported** for `in`, `not in` and `any`: the search domain on `hr.job.skill` and the returned `job_skill_ids in <ids>` filter. Another operator raises `UnsupportedJobSkillSearchOperator`, like `NotImplementedError` (`:35-36`). The `_search` call is the caller's. |
| `_compute_skill_ids` | `51-54` | `computeSkillIds` | **Ported**: the linked skill ids as a recordset union (unique, first-seen order). |
| `create` | `56-61` | `mergeJobSkillCommands` | **Ported** for the merge: `current_job_skill_ids` commands are prepended to `job_skill_ids`. `_get_transformed_commands` is DML and out of scope. |
| `write` | `63-67` | `mergeJobSkillCommands` | **Ported** for the merge, same as create. |

## Verified versus unknown

**Verified** by `packages/addon-hr-skills/tests/` (64 tests across five
files): skill type color draw, order, display name, level count, content check,
default-level onchange and copy plan; skill sequence default, order, display
name and color; skill level order, progress check, technical flag, default
level selection and default exclusivity (including the `test_resource` and
tour sequences); job skill identity constants, valid-from default, default
skill type, skill default and display name; job current skills, search domain
for all three operators, unsupported operator, skill id union, command merge
and field domain. Odoo test cases are cited where they exist
(`tests/test_resource.py:28-49`, `tests/test_ui.py:36-43` with the skill type
tour, `tests/test_certification_activities.py:78`); every other expected value
is transcribed from the Odoo source. No differential run against a live Odoo
is included in this slice.

**Unknown**: ORM compute/store/depends wiring and recompute triggers,
multi-record recordsets, context and company-dependent values, translation
resolution (the `name` columns are jsonb in the rewrite), database collation
for text ordering, one2many command semantics and onchange plumbing, random
source behavior, access rules, views, data files and DML. The certification
overlap constraint and the command transformation are not ported, so their
interaction with job skills is unknown.

Evidence: `odoo-old/addons/hr_skills/models/{hr_skill_type,hr_skill,
hr_skill_level,hr_job_skill,hr_job,hr_individual_skill_mixin}.py`,
`odoo-old/addons/hr_skills/tests/{test_resource,test_ui,
test_certification_activities,test_employee_skill}.py`,
`odoo-old/addons/hr_skills/static/tests/tours/skills_type_tours.js`,
`odoo-old/addons/hr_skills/data/{hr_skill_data,hr_skill_demo}.xml`, the HR
skills schema in `packages/pkg-db/prisma/models/hr_skills/hr_skills.prisma`
and the tests under `packages/addon-hr-skills/tests/`.

## Intentional differences

- Odoo's empty recordset or `False` many2one is `null`; ids are opaque
  `bigint` values.
- Checks return a short message or `null` instead of raising
  `ValidationError`; the messages are the Odoo constraint messages.
- `_read_group` results, the random source, the context today and the ids
  matched by a search are inputs, not ORM or `random` calls.
- Order comparators use code-unit string order, not the database collation.
- `_search_current_job_skill_ids` returns a domain instead of running the
  search. The `not in` branch keeps Odoo's `('id', 'in', value)` condition
  (`:45-46`), so its positive filter domain is the same as for `in`; how the
  ORM treats that for a negative operator is unknown.
- `planSkillTypeCopy` returns structured create commands instead of Odoo
  command tuples.
- `computeSkillLevelId` keeps the first record when several levels are
  default; Odoo's many2one assignment raises `ValueError` for more than one
  record (`odoo/orm/fields_relational.py:326-334`). The default-level
  exclusivity normally prevents that state.
