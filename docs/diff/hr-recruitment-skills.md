# HR recruitment skills

Status of the `hr_recruitment_skills` bridge slice: the skill computes,
defaults and pure helpers of `hr.applicant`, `hr.applicant.skill` and
`hr.job`. Reference: Odoo 20.0 at `67611077d3ee`,
`addons/hr_recruitment_skills/models/` (381 lines across the three model
files plus `__init__.py`: `hr_applicant.py` 236, `hr_applicant_skill.py` 36,
`hr_job.py` 103 and `__init__.py` 6).

The behavior lives in `packages/addon-hr-recruitment-skills` (entry point
`index.ts`, implementation private under `lib/`). The addon tier is declared
in `.dependency-cruiser.cjs` (tier 4, a peer of `addon-hr-maintenance`, above
`addon-hr-recruitment` and `addon-hr-skills`). It reuses
`computeSkillIds`/`mergeJobSkillCommands` from `addon-hr-skills` and
`computeDisplayName` from `addon-hr-recruitment`.

"Ported" means the pure body is in `addon-hr-recruitment-skills` and
unit-tested against plain values; it does not mean the ORM wiring, the
searches, the views or the DML are ported. Odoo's `False` is `null` for ids
and dates, `0` for numeric fields and the empty list for x2many results.

## hr.applicant.skill (`hr_applicant_skill.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_linked_field_name` | `20-21` | `APPLICANT_SKILL_LINKED_FIELD` | **Ported**: `applicant_id`. |
| `_get_current_skills_by_applicant` | `23-36` | `getCurrentSkillsByApplicant` | **Ported**: per (applicant, skill) group keep rows whose `valid_to` is empty or today or later; a certification with no such row keeps its single most recent expired row (`max(key=valid_to)`, first on a tie). Returns the recordset per applicant as ids (`+=` concatenation, no dedupe); a missing applicant is empty. Evidence: Odoo `tests/test_applicant_skills.py` setUpClass `:13-96` (five rows, four current), `test_duplicate_certifications_in_the_past_are_not_created` `:468-497`. |
| `applicant_id`, mixin fields | `13-18` | - | **Out of scope**: storage. The mixin behavior is in `addon-hr-skills`. |

## hr.applicant (`hr_applicant.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_current_applicant_skill_ids` | `39-43` | `getCurrentSkillsByApplicant` | **Ported**: the helper returns the map the compute assigns per applicant. Assigning the one2many is the caller's. |
| `_compute_skill_ids` | `45-48` | `computeApplicantSkillIds` | **Ported**: `applicant_skill_ids.skill_id` as a recordset union (unique, first-seen order), reusing `addon-hr-skills` `computeSkillIds`. |
| `_compute_matching_skill_ids` | `50-69` | `computeMatchingSkillIds` | **Ported**: matching ids, missing ids and the degree-match flag. **Gap**: the `matching_job_id` browse is the caller's resolved job; the m2m assignments are the caller's. Evidence: `test_compute_matching_skill_ids_scores_and_missing_skills` `:507-555`, `test_compute_matching_skill_ids_with_matching_job_context` `:557-590`, `test_compute_matching_skill_ids_without_requirements` `:592-604`. |
| `_compute_matching_score` | `71-77` | `computeMatchingScores` | **Ported**: the per-applicant score assignment is the caller's; the score body is below. |
| `_get_matching_scores` | `79-105` | `computeMatchingScores` | **Ported**: job total (skill progress plus degree * 100), degree part only above job degree 1, per-skill `min(level, job level * 2)`, Python half-to-even rounding, matching = degree + skills (can exceed 100). Evidence: the Odoo example (degree 41, skills 37, matching 78) and the context example (skills 200, matching 200) in the tests above; `test_job_with_no_skills_and_degree_with_score_zero` `:499-505`. |
| `_get_employee_create_vals` | `107-121` | `getEmployeeSkillCreateVals` | **Partial**: the skill values are ported; the super values and the CREATE command wrapping are the caller's. Evidence: `tests/test_recruitment_skills.py` `test_create_employee_from_skilled_applicant` `:351-378`. |
| `_map_applicant_skill_ids_to_other_applicant_skill_ids` | `123-163` | `mapApplicantSkillCommands` | **Ported**: update maps to the target row for the same skill or becomes a create with the source skill/type and the new level; delete maps to a delete or is dropped; other commands pass through. Evidence: `test_update_skill_on_applicant_with_talent_and_linked_applicants` `:190-220`, `test_delete_skill_on_applicant_with_talent_and_linked_applicants` `:222-249`. |
| `action_job_add_applicants` | `165-177` | `getJobAddApplicantsContext` | **Partial**: the context fields are ported for a single applicant, with `active_applicant_job_ids` as the concatenation `self.job_id + ...`, duplicates kept (`BaseModel.__add__`, odoo/orm/models.py:6015-6025; `.ids`, :5391-5395). **Gap**: the super action, the context assignment, the similar-applicant search and the pool records are the caller's; the search rows are inputs. Evidence: `test_move_applicant_to_matching_job` `:317-349` goes through the action, which does not assert the job ids. |
| `action_add_to_job` | `179-188` | - | **Out of scope**: ORM write, xml id reference and the `literal_eval` action context. |
| `create` | `190-197` | `mergeApplicantSkillCommands` | **Partial**: the current commands are prepended to the applicant commands, reusing `addon-hr-skills` `mergeJobSkillCommands`. **Gap**: `_get_transformed_commands` and the create are the caller's. |
| `write` | `199-213` | `mergeApplicantSkillCommands`, `mapApplicantSkillCommands` | **Partial**: the command merge and the talent-pool remap are ported. **Gap**: `_get_transformed_commands` (out of scope in `addon-hr-skills` too), the grouping and the sync writes. |
| `_compute_display_name` | `215-223` | `computeApplicantDisplayName` | **Ported**: base name from `addon-hr-recruitment`, then under `show_matching_score_in_name` a truthy score appends `" \t --<score:.0f>%--"` and the result is trimmed. Evidence: `test_display_name_with_matching_score_context` `:621-638` (`"Test Applicant \t --100%--"`). |
| `name_search` | `225-236` | `rankApplicantsForNameSearch` | **Partial**: under the context flag, sort by the computed score (context job) or stored score descending and take the limit. **Gap**: the domain and the search. Source-transcribed; no Odoo test asserts it. |
| field definitions | `11-37` | - | **Out of scope**: storage, related fields and depends wiring. |

## hr.job (`hr_job.py`)

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_compute_applicant_matching_score` | `18-44` | `computeApplicantMatchingScore` | **Ported**: with an active applicant and job skills, the score is applicant total over job total times 100 (degree when the job degree is above 1, plus `min(applicant level, job level * 2)` per job skill), 0 when the total is 0; matching/missing ids from the unique job skills. **Gap**: the context browse and the m2m assignments. Evidence: `test_job_matching_score_with_zero_progress_skill` `:606-619`; the 143/184 score is derived from the `test_compute_matching_skill_ids_scores_and_missing_skills` fixture and is not asserted by Odoo. |
| `action_search_matching_applicants` | `46-77` | `computeMatchingApplicantsActionContext`, `computeMatchingApplicantsDomain`, `planMatchingApplicantSequences` | **Partial**: the context mutation (`matching_job_id`, delete `search_default_applicants`, `search_default_talents`), the domain and the sequence plan are ported. **Gap**: the action record, xml refs, views, help markup, search and the sequence writes. Evidence: `test_move_applicant_to_matching_job` `:317-349`. |
| `_compute_display_name` | `79-85` | `computeJobDisplayName` | **Ported**: under the flag and a truthy score, append `" \t --<score:.0f>%--"` to the base name. Source-transcribed; no Odoo test asserts it. |
| `name_search` | `87-96` | `rankJobsForNameSearch` | **Partial**: exclude `active_applicant_job_ids`, sort by `(no_of_recruitment > 0, applicant_matching_score)` descending (stable) and take the limit. **Gap**: the `search_fetch`. Source-transcribed; no Odoo test asserts it. |
| `action_job_add_applicants` | `98-103` | `getJobAddApplicantsActionContext` | **Partial**: the context fields are ported for a single job. **Gap**: the super action and the context assignment. |
| field definitions | `11-16` | - | **Out of scope**: storage, computes and groups. |

These models declare no `@api.constrains` checks of their own: the skill
date, type, level and overlap checks come from `hr.individual.skill.mixin`
and are covered by `addon-hr-skills` (`docs/diff/hr-skills-mixin.md`).

## Verified versus unknown

**Verified** by `packages/addon-hr-recruitment-skills/tests/` (55 tests across
6 files): current applicant skills with validity windows, expired
certification representative and group concatenation; the skill-id union; the
command merge; the update/delete/passthrough command mapping; employee skill
values; matching and missing skill ids with and without a job, the degree
match flag, and the matching scores including Odoo's 41/37/78 and 0/200/200
and Python's half-to-even rounding; applicant display-name suffixes and
name-search ranking; job-side matching score, display name and name-search
ordering; and the action context/domain/sequence plans, including the
applicant job id concatenation with duplicates. Expected values are
transcribed from the Odoo source, and the cases with an Odoo test are cited
above. No differential run against a live Odoo is included.

**Unknown**:

- ORM compute/store/depends wiring and recompute order; multi-record
  recordsets (the ports handle one record or take rows).
- The read order of stored many2many fields (Odoo orders by the comodel's
  `_order`; the ports keep first-seen order).
- Context-dependent values (`matching_job_id`, `active_applicant_id`,
  `show_matching_score_in_name`, `show_partner_name`, `skills_synced`),
  company-dependent fields and access rights.
- The searches behind the similar applicants, pool linked applicants,
  matching applicants and job name search; their rows are inputs.
- `_get_transformed_commands` and the write pipeline that versions, archives,
  creates and deletes applicant skills.
- The exact rendering of Python's float formatting beyond the tested cases.
- Mail, chatter, views, security, attachments, wizards and DML.

## Intentional differences

- Odoo's `False` is `null` (ids, dates), `0` (numeric fields) or `[]`
  (x2many results); ids are `bigint`.
- One2many commands are plan objects (`create`/`update`/`delete`/
  `passthrough`) with camelCase values instead of ORM tuples.
- A command that names a row outside the supplied lists throws an `Error`;
  Odoo raises `KeyError`. Likewise `mapApplicantSkillCommands` throws when
  an update command has no `skillLevelId` to build the create from
  (applicant-skill.ts:191); Odoo's `values["skill_level_id"]` raises
  `KeyError` (hr_applicant.py:153).
- The current-skills helper returns a `Map` of ids per applicant instead of
  assigning a recordset.
- Matching scores use a shared Python half-to-even rounding helper; the
  negative-sign edge of `format()` is not reproduced.

## Evidence

- `odoo-old/addons/hr_recruitment_skills/models/hr_applicant.py`,
  `hr_applicant_skill.py`, `hr_job.py`
- `odoo-old/addons/hr_recruitment_skills/tests/test_applicant_skills.py`,
  `test_recruitment_skills.py`
- `odoo-old/addons/hr_skills/models/hr_individual_skill_mixin.py`,
  `hr_employee_skill.py` (the mixin and the parallel employee helper)
- The tests under `packages/addon-hr-recruitment-skills/tests/`
