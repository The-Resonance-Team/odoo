# HR skills employee skills and resume lines

## Scope and status

This slice ports the pure parts of the `hr_skills` extensions of
`hr.employee.skill`, `hr.employee`, `hr.resume.line`,
`hr.resume.line.type`, `resource.resource` and `hr.employee.public`.
The code lives in `packages/addon-hr-skills` (entry point `index.ts`,
implementation private under `lib/`), which depends on `addon-hr` for the
`CalendarDate` type only. The addon sits at tier 2 in
`.dependency-cruiser.cjs`, a peer of `addon-hr`.

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`. "Ported" means the pure body is in `addon-hr-skills` and
unit-tested against plain values; it does not mean the ORM wiring, the
searches, the database, the translations or the views are ported. There is no
differential run against a running Odoo in this slice.

Out of scope, per the ticket: the certification activity
(`_add_certification_activity_to_employees`), the reports (the CV report and
the wizard), the scenario/demo loading, and ORM/DML (`create`, `write`,
searches, record assignment, action dictionaries).

## Method mapping

### `hr.employee.skill` (`hr_employee_skill.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_linked_field_name` | `15-16` | none | **Out of scope**: returns `'employee_id'`; the port's rows carry `employeeId` directly. |
| `get_current_skills_by_employee` | `18-33` | `getCurrentSkillsByEmployee` | **Ported**: grouping by (employee, skill), the open-or-not-yet-ended filter (`valid_to` unset or `>= today`), and the expired-certification fallback (when no row is valid, the expired rows sharing the latest `valid_to`). `+=` is recordset concatenation, and a missing employee reads as empty. `today` (`fields.Date.context_today`) is an input. Evidence: Odoo `test_employee_skill.py` setUpClass `:98-132` and `test_same_certification_with_different_levels_but_same_dates_can_coexist` `:458` (3 current of 5), `test_create_scrum_50_and_edit_it_to_french_a1` `:210-212`, `test_duplicate_certifications_in_the_past_are_not_created` `:487-489` in `tests/employee-skill.test.ts`. |
| `open_hr_employee_skill_modal` | `35-47` | none | **Out of scope**: UI action dictionary and view reference. |
| `action_hr_employee_skill_certification` | `49-69` | none | **Out of scope**: UI action, access group and translated help text. |
| `action_new_certification`, `action_save` | `71-75` | none | **Out of scope**: UI actions. |
| `company_id` related | `13` | none | **Out of scope**: ORM related to the employee company. |

### `hr.employee` (`hr_employee.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| fields `resume_line_ids`, `employee_skill_ids`, `current_employee_skill_ids`, `skill_ids`, `certification_ids`, `display_certification_page` | `18-25` | value inputs, `selectActiveSkillTypeSkillIds` | **Out of scope**: storage, one2many and related wiring. The `employee_skill_ids` domain `[('skill_type_id.active', '=', True)]` (:19-20) is ported as the active skill-type selection. |
| `_compute_current_employee_skill_ids` | `27-31` | `computeCurrentEmployeeSkillIds` | **Ported**: reads the employee entry of the current-skills map; the defaultdict's empty recordset for a missing key reads as empty. **Gap**: the search and the record assignment. |
| `_compute_skill_ids` | `33-36` | `computeEmployeeSkillIds` (aliased: `hr.job` has its own `computeSkillIds`) | **Ported**: the many2one read over several records is a recordset union without duplicates in first-occurrence order (`odoo/orm/fields_relational.py:357-361`). |
| `_compute_certification_ids` | `38-41` | `computeCertificationIds` | **Ported**: `filtered('is_certification')` in record order. |
| `_compute_display_certification_page` | `43-44` | `computeDisplayCertificationPage` | **Ported** for the decision: any positive count shows the page (the search is limited to one). **Gap**: `search_count`. |
| `create` | `46-52` | none | **Out of scope**: ORM create and command merge. |
| `write` | `54-59` | none | **Out of scope**: ORM write and command merge. |
| `_add_certification_activity_to_employees` | `61-146` | none | **Out of scope**: mail activities, searches and DML (the ticket excludes the certification activity). |
| `_load_scenario` | `148-154` | none | **Out of scope**: data loading. |
| `get_internal_resume_lines` | `156-212` | `getInternalResumeLines`, `checkResumeAccess` | **Partially ported**: the interval computation is ported (merge of continuous versions with the same title, split on a title change or a contract gap, closing on a title-less version, reversed result) and the access guard returns the AccessError message. **Gap**: resolving `res_id`/`res_model`, the `res.users` to employee mapping, the sudo browse, the version search and the record-rule check behind `has_access('read')`. The caller supplies the versions in `hr.version` order (`date_version`) and the access boolean. Evidence: no Odoo unit test covers the method; cases derive from the source in `tests/internal-resume-lines.test.ts`. |
| `_store_avatar_card_fields` | `214-216` | none | **Out of scope**: mail Store field list. |
| `load_demo_data` | `218-221` | none | **Out of scope**: data loading. |

### `hr.resume.line` (`hr_resume_line.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order` | `11` | `compareResumeLineOrder` | **Ported** for the default order: `line_type_id` ascending delegates to `hr.resume.line.type._order` and NULLs sort last; `date_end desc` puts open ends first and then the later end; `date_start desc` the later start. PostgreSQL's default null placement is documented. Evidence: `tests/resume-line-order.test.ts`; the SQL collation and the tie order are unknown. |
| fields `employee_id` ... `resume_line_properties` | `13-36` | none | **Out of scope**: storage, related fields (`avatar_128`, `company_id`, `department_id`, `is_course`), selection and defaults. |
| `_date_check` | `38-41` | `checkResumeLineDates` | **Ported** as the message: the SQL check `date_start <= date_end OR date_end IS NULL`; Odoo lets the database raise, the port returns the constraint message. Evidence: `tests/resume-line.test.ts` (derived from the source). |
| `_onchange_external_url` | `43-48` | `computeResumeLineName` | **Ported**: an unnamed line takes the fourth regex group of its URL, capitalized like Python's `str.capitalize`. The onchange transport is out. Evidence: `tests/resume-line.test.ts` (derived from the source; the only Odoo test creating a course line is `test_employee_skill.py:140-145`). |
| `_compute_external_url` | `50-54` | `computeExternalUrl` | **Ported**: only the `external` course type keeps its URL. The stored value is an input. |
| `_compute_color` | `56-60` | `computeResumeLineColor` | **Ported**: an `external` course line is `#a2a2a2`, others keep their value (`#000000` default). The `hr_skills_event` and `hr_skills_slides` overrides are outside this slice. |

### `hr.resume.line.type` (`hr_resume_line_type.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order` | `10` | `compareResumeLineTypeOrder` | **Ported**: ascending `sequence`; equal sequences have no declared tiebreak. Evidence: `tests/resume-line-order.test.ts`. |
| fields `name`, `sequence`, `is_course`, `resume_line_type_properties_definition` | `12-15` | none | **Out of scope**: storage, translation, defaults (`sequence` 10, `is_course` false) and properties. |

### `resource.resource` (`resource_resource.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `employee_skill_ids` related | `9` | `computeResourceEmployeeSkillIds` | **Ported** for the value resolution: Odoo traverses a related chain field by field and slices every intermediate relational value to its first record (`value[name][:1]`, `odoo/orm/fields.py:759-762`), so the resource sees the skills of its first employee (`hr.employee._order = "name, id"`) and none without an employee. The one2many domain `[('skill_type_id.active', '=', True)]` is ANDed into the final read (`odoo/orm/fields_relational.py:1007`), so archived skill types are hidden on the resource too; the ids handed to the port are already filtered by that read. **Out of scope**: the ORM related field. Evidence: Odoo `test_resource.py:8-49` (`test_availability_skills_infos_resource` asserts the resource value equals the employee's) in `tests/related-extensions.test.ts`. |

### `hr.employee.public` (`hr_employee_public.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `resume_line_ids`, `employee_skill_ids`, `current_employee_skill_ids`, `certification_ids`, `display_certification_page` | `9-14` | `selectActiveSkillTypeSkillIds` | **Partially ported**: the `employee_skill_ids` domain `[('skill_type_id.active', '=', True)]` (:10-11, shared with `hr.employee`) is ported (rows of archived skill types hidden, record order kept). The other fields are plain one2many or related mirrors of the employee with no pure body; the ORM forwarding is out of scope. Evidence: `tests/related-extensions.test.ts` (derived from the source; no Odoo test asserts these fields). |

## Intentional differences

| Difference | Status |
| --- | --- |
| Recordsets become plain rows with `bigint` ids and camelCase fields; `False` dates and chars are `null`. | Intentional; the caller does the ORM mapping. |
| Checks return Odoo's message instead of raising `ValidationError` / `AccessError`. | Intentional boundary. |
| Searches, record assignment, sudo and access rules are replaced by inputs supplied by the caller. | Intentional boundary. |
| `getCurrentSkillsByEmployee` returns a `Map` of id lists instead of a recordset dictionary. | Intentional; insertion order and per-group order are preserved. |
| The Odoo `_order` comparators reproduce PostgreSQL's default null placement but not its collation. | Unknown for non-ASCII or locale-specific names. |
| In `getInternalResumeLines`, the branches that close an interval on a title-less version (`:174-183`, `:204-211`) are transcribed, but the loop invariants appear to make them unreachable: an open interval is only set when the current and next versions share a title. | Unknown against Odoo; kept for parity. |

## Verified versus unknown

**Verified** by `packages/addon-hr-skills/tests/` (50 tests across 6 files):
current employee skills for the Odoo setup table, expired certifications with
and without a valid row, the inclusive `valid_to` bound, per-employee
grouping and concatenation order; the employee computes for current skill ids,
skill-id union and dedupe, certification filter and the certification page
flag; internal resume-line intervals for a single version with and without a
contract, merged continuous versions, contract starts, title changes, contract
gaps, title-less versions and the reversed output, plus the access message;
resume-line date check, URL-derived name and capitalization, external URL
clearing and course colors; resume-line and resume-line-type `_order`
comparators including null placement; and the resource first-employee
visibility and the active skill-type selection shared by the employee and the
public employee.

**Unknown**: no differential run against a live Odoo registry; ORM
compute/store/depends/related wiring and recompute triggers; context values
(`context_today` timezone, active test, allowed companies); access rights and
record rules; translated labels; the SQL collation and tie order of
`_order`; the exact behavior of the unreachable interval branches; Unicode
edge cases of Python's `str.capitalize`; and every search, create, write,
unlink and action listed as a gap or out of scope above.

## Evidence

- Odoo 20 at `67611077d3ee`:
  `addons/hr_skills/models/hr_employee_skill.py:15-75`,
  `hr_employee.py:18-221`,
  `hr_resume_line.py:11-60`,
  `hr_resume_line_type.py:10-15`,
  `resource_resource.py:9`,
  `hr_employee_public.py:9-14`;
  `odoo/orm/fields.py:759-762`, `odoo/orm/fields_relational.py:357-361`,
  `odoo/orm/models.py:4741-4870,5599-5646`.
- Odoo tests: `addons/hr_skills/tests/test_employee_skill.py:98-132,210-212,458,487-489`,
  `addons/hr_skills/tests/test_resource.py:8-49`.
- Rewrite tests: `packages/addon-hr-skills/tests/`.
