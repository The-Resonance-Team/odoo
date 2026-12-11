# HR skills individual skill mixin

## Scope and status

Odoo 20 `hr.individual.skill.mixin` is the abstract skill-level model shared by
employee skills, job skills and applicant skills. This slice ports its pure
computes, defaults, onchanges, checks and the pure parts of its helpers.

The code lives in `packages/addon-hr-skills` (entry point `index.ts`,
implementation private under `lib/`). The addon sits at tier 2 in
`.dependency-cruiser.cjs`, a peer of `addon-hr`; it depends on `addon-hr` for
the `CalendarDate` type only. `addon-hr` keeps its date helpers private, so the
package has a small local `lib/calendar-date.ts` (`addDays`, `DATE_MAX`).

Odoo references are to the pinned `odoo-old` 20.0 checkout at commit
`67611077d3ee`, `addons/hr_skills/models/hr_individual_skill_mixin.py` unless
stated otherwise. "Ported" means the pure body is in `addon-hr-skills` and
unit-tested against plain values; it does not mean the ORM wiring, the
searches, the translations or the views are ported.

The ticket's scope mentions resume-line synchronization. This mixin has no
resume-line method; resume lines live in `hr_resume_line.py` and
`hr_employee.py`, outside this slice.

## Method mapping

| Odoo 20 method | Source | Rewrite entry point | Status and evidence |
| --- | --- | --- | --- |
| `_order`, `_rec_name` | `14-15` | `compareIndividualSkillOrder` | **Ported** for `_order` only: `skill_type_id` ascending delegates to `hr.skill.type._order` (`sequence, name`) and `skill_level_id desc` reverses `hr.skill.level._order` (`level_progress`). `_rec_name` and the SQL ordering are out of scope. Evidence: `tests/individual-skill.test.ts`. Collation and null many2one order are unknown. |
| `_linked_field_name` | `17-18` | none | **Out of scope**: abstract hook; the caller passes `linkedId` in the value objects. |
| `_get_passive_fields` | `20-34` | `getPassiveFields` | **Ported**: the base mixin returns an empty list. |
| `_can_edit_certification_validity_period` | `36-40` | `canEditCertificationValidityPeriod` | **Ported**: true for the base mixin; the `hr.job.skill` override (false) is a caller value. |
| `_default_skill_type_id` | `42-45` | `selectDefaultSkillTypeId` | **Ported** for the selection: with `certificate_skill` the first certification, else the first type. **Gap**: the two searches, the active filter and `hr.skill.type._order` are the caller's; it supplies the ordered rows. |
| `skill_id`, `skill_level_id`, `skill_type_id`, `valid_from`, `valid_to`, `certificate_file`, `display_warning_message` fields | `47-64` | value types in `lib/types.ts` | **Out of scope**: storage, domains, defaults and the binary field. |
| `level_progress`, `color`, `levels_count`, `is_certification` related fields | `54-62` | `computeLevelProgress`, `computeColor`, `computeLevelsCount`, `computeIsCertification` | **Ported**: an empty related record reads as Odoo's falsy value (0 or false). Evidence: `tests/individual-skill.test.ts` (level progression case). |
| `_check_not_overlapping_regular_skill` | `66-110` | `checkNotOverlappingRegularSkill` | **Ported** as the ValidationError text built from the overlapping pairs; raising is the caller's. Evidence: message shape in `tests/overlap.test.ts`. |
| `_get_overlapping_individual_skill` | `112-194` | `findOverlappingIndividualSkills` | **Ported** for the matching: certification keys on linked record, skill, level and exact range when the validity is editable; regular skills key on linked record and skill with Odoo's date clauses; a value never matches itself. **Gap**: the `Domain` construction and the search; the caller supplies the rows. Evidence: Odoo `test_add_odoo_50_from_2_mar_to_infinite` (`test_employee_skill.py:252-265`), `test_same_certification_with_different_levels_but_same_dates_can_coexist` (`:455-471`), `test_rpc_call_editing_range_date_regular_skill` (`:505-552`) in `tests/overlap.test.ts`. |
| `_check_date` | `196-205` | `checkDate` | **Ported**: one line per reversed range, concatenated without a separator like Odoo; returns the message instead of raising. Evidence: `tests/individual-skill.test.ts`. |
| `_check_skill_type` | `207-212` | `checkSkillType` | **Ported**: the skill must belong to the type's skills; returns the message. Evidence: `tests/individual-skill.test.ts`. |
| `_check_skill_level` | `214-219` | `checkSkillLevel` | **Ported**: the level must belong to the type's levels; returns the message. Evidence: `tests/individual-skill.test.ts`. |
| `_compute_certification_skill_type_count` | `221-224` | `computeCertificationSkillTypeCount` | **Ported** for the count given the type rows. **Gap**: `search_count`. |
| `_onchange_is_certification` | `226-230` | `computeIsCertificationOnchange` | **Ported**: `valid_from` resets to today; an uncertified skill clears `valid_to`. Evidence: `tests/individual-skill.test.ts`. |
| `_compute_skill_id` | `232-238` | `computeSkillId` | **Ported** once: first skill of the type (the caller supplies `hr.skill._order`); no type or no skill clears it. The single implementation lives in `lib/hr-job-skill.ts`. Evidence: `tests/hr-job-skill.test.ts`, `tests/individual-skill.test.ts`. |
| `_compute_skill_level_id` | `240-247` | `computeSkillLevelId` | **Ported** once: no skill clears it; else the first `default_level`, else the first level. The single implementation lives in `lib/hr-skill-level.ts`. Evidence: `tests/individual-skill.test.ts` (default level selection). |
| `_compute_display_name` | `249-252` | `computeDisplayName` | **Ported**: `"<skill>: <level>"`, with Python's `False` for an empty many2one. Evidence: `tests/individual-skill.test.ts`. |
| `_onchange_valid_date` | `254-256` | `computeDisplayWarningMessage` | **Ported**: true only when both dates are set and the stop is before the start. Evidence: `tests/individual-skill.test.ts`. |
| `_expire_individual_skills` | `258-295` | `planExpireIndividualSkills` | **Ported** for the decision: recent or already stopped skills are removed, the rest archived at yesterday, and an archive candidate that would overlap is removed instead. **Out of scope**: emitting the `[2, id]` and `[1, id, vals]` commands. **Gap**: the overlap search (the caller supplies `existingSkills`). Evidence: Odoo `test_archiving_vs_deleting_regular_skill` (`:304-349`), `test_archiving_vs_deleting_certification` (`:350-372`) in `tests/expire.test.ts`. |
| `_create_individual_skills` | `297-416` | `planCreateIndividualSkills` | **Partial**: the dedupe by linked record/skill/range, the exact-certification skip, the certification-type switch and the archive grouping are ported as a plan. **Gap**: the searches, the validity domain, the `_expire_individual_skills` call and the CREATE command assembly. Evidence: Odoo `test_multiple_exact_same_skills_are_deduplicated_before_creation` (`:414-433`), `test_multiple_same_skill_different_level_are_deduplicated_before_creation` (`:434-454`), `test_same_certification_with_different_levels_but_same_dates_can_coexist` (`:455-471`), `test_duplicate_certifications_in_the_past_are_not_created` (`:472-504`) in `tests/create.test.ts`. |
| `_write_individual_skills` | `418-483` | none | **Out of scope**: ORM write pipeline; it reads field metadata, creates records and calls expire/create. Its certification date choice and passive-field extraction are not ported in this slice. |
| `_get_transformed_commands` | `485-541` | none | **Out of scope**: command orchestration (create/write/unlink) and the mixed-command reset. |

## Related work outside this package

`hr.employee.skill.get_current_skills_by_employee` and the `hr.employee`
skill computes live in `hr_employee_skill.py` and `hr_employee.py`, not in the
mixin. The resume-line models are `hr_resume_line.py` and
`hr_resume_line_type.py`. All are outside this slice.

## Intentional differences

| Difference | Status |
| --- | --- |
| Odoo recordsets become plain value objects with `bigint` ids and camelCase fields. | Intentional; the caller does the ORM mapping. |
| Checks return the message; Odoo raises `ValidationError`. | Intentional boundary. |
| Searches, domains and recordset unions are replaced by rows supplied by the caller. | Intentional boundary. |
| Command lists become plans (`removeIds`, `archiveIds`, `creates`). | Intentional boundary; the DML is not ported. |
| In the overlap date clauses, a new value without `valid_to` is compared at `DATE_MAX`. Odoo would compare a date to `False` and raise a Python `TypeError` in that branch. | Intentional; the open end is the evident intent. Unknown against Odoo. |
| An empty date in a message renders as `False`, matching Python's `str`. | Intentional parity quirk. |
| Skill-name ordering is plain string comparison; Odoo orders in SQL with the database collation. | Unknown for non-ASCII or locale-specific names. |

## Verified versus unknown

**Verified** by `packages/addon-hr-skills/tests/` (45 tests across 4 files):
related level progress, color, level count and certification; default level
selection and skill selection; display name including the `False` rendering;
the validity warning; the certification onchange; default skill type
selection with and without the certificate context; certification type count;
the passive-field and validity-edit hooks; the `_order` comparator; date,
skill-type and skill-level check messages; certification versus regular
overlap, self-exclusion, adjacent versus intersecting ranges and the overlap
message; expire decisions for recent, stopped, archived and overlapping
records; and create dedupe, certification duplicate skip, differing-level
coexistence and archive grouping. Odoo test names are cited where the case
exists; the rest is transcribed from the source.

**Unknown**: no differential run against a live Odoo registry; the SQL
collation and null many2one ordering of `_order`; the exact Odoo behavior when
a new overlap value has no stop date; the `_write_individual_skills` and
`_get_transformed_commands` pipelines; every ORM search, create, write and
unlink listed as a gap or out of scope above.
