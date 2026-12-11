// Pure parts of Odoo 20 hr.applicant.skill and the skill side of hr.applicant.
// Source: odoo-old/addons/hr_recruitment_skills/models/ (pinned 67611077d3ee)
//   hr_applicant_skill.py:
//     _linked_field_name                :20-21
//     _get_current_skills_by_applicant  :23-36
//   hr_applicant.py:
//     _compute_current_applicant_skill_ids :39-43
//     _compute_skill_ids                   :45-48
//     _get_employee_create_vals            :107-121
//     _map_applicant_skill_ids_to_other_applicant_skill_ids :123-163
//     create                               :190-197
//     write                                :199-213
// Recordsets, searches and _get_transformed_commands stay in the caller.

import { computeSkillIds, mergeJobSkillCommands } from '@odoo/addon-hr-skills';

/** `_linked_field_name` (hr_applicant_skill.py:20-21). */
export const APPLICANT_SKILL_LINKED_FIELD = 'applicant_id';

/** One hr.applicant.skill row as the current-skills compute reads it. */
export interface ApplicantSkillRef {
  readonly id: bigint;
  readonly applicantId: bigint;
  readonly skillId: bigint;
  /** `skill_type_id.is_certification` of the row's skill. */
  readonly skillTypeIsCertification: boolean;
  /** `valid_to`; null is Odoo's False (open-ended). */
  readonly validTo: string | null;
}

/**
 * `_get_current_skills_by_applicant` (hr_applicant_skill.py:23-36), assigned
 * per applicant by `_compute_current_applicant_skill_ids` (hr_applicant.py:39-43):
 * for each (applicant, skill) group keep the rows whose validity is open or
 * ends today or later. A certification with no valid row contributes instead
 * its single most recent expired row (`max(key=valid_to)`, first on a tie), so
 * one representative of an expired certification survives per skill. The
 * result is the recordset per applicant (`+=` concatenation, no
 * deduplication); a missing applicant reads as empty, like the defaultdict.
 *
 * `today` is `fields.Date.context_today` (YYYY-MM-DD). Rows arrive in `self`
 * order (`_order = "skill_type_id, skill_level_id desc"`), which fixes the
 * group order and the per-group order.
 */
export function getCurrentSkillsByApplicant(
  applicantSkills: readonly ApplicantSkillRef[],
  today: string,
): Map<bigint, bigint[]> {
  const groups = new Map<string, ApplicantSkillRef[]>();
  for (const skill of applicantSkills) {
    const key = `${skill.applicantId}|${skill.skillId}`;
    const group = groups.get(key);
    if (group) group.push(skill);
    else groups.set(key, [skill]);
  }

  const result = new Map<bigint, bigint[]>();
  const append = (applicantId: bigint, ids: readonly bigint[]): void => {
    const current = result.get(applicantId);
    if (current) current.push(...ids);
    else result.set(applicantId, [...ids]);
  };

  for (const group of groups.values()) {
    const applicantId = group[0]?.applicantId;
    if (applicantId === undefined) continue;
    const valid = group.filter((skill) => skill.validTo === null || skill.validTo >= today);
    const isCertification = group[0]?.skillTypeIsCertification ?? false;
    if (isCertification && valid.length === 0) {
      // An expired certification group has a stop date on every row (a null
      // valid_to is always valid), so the max never compares null.
      let latest = group[0] as ApplicantSkillRef;
      for (const skill of group) {
        if (skill.validTo !== null && (latest.validTo === null || skill.validTo > latest.validTo)) {
          latest = skill;
        }
      }
      append(applicantId, [latest.id]);
      continue;
    }
    append(
      applicantId,
      valid.map((skill) => skill.id),
    );
  }
  return result;
}

/**
 * `_compute_skill_ids` (hr_applicant.py:45-48): `applicant_skill_ids.skill_id`
 * as a recordset union, i.e. unique skill ids in first-seen order.
 */
export function computeApplicantSkillIds(
  applicantSkills: readonly { readonly skillId: bigint }[],
): bigint[] {
  return computeSkillIds(applicantSkills);
}

/**
 * `create` (hr_applicant.py:190-197) and `write` (:199-213): the
 * `current_applicant_skill_ids` commands are prepended to the
 * `applicant_skill_ids` commands. The `_get_transformed_commands` step that
 * follows is DML and stays in the caller.
 */
export function mergeApplicantSkillCommands<T>(
  currentCommands: readonly T[],
  applicantSkillCommands: readonly T[],
): T[] {
  return mergeJobSkillCommands(currentCommands, applicantSkillCommands);
}

/** The camelCase values an applicant-skill command carries. */
export interface ApplicantSkillValues {
  readonly skillLevelId?: bigint;
  readonly [field: string]: unknown;
}

/**
 * One one2many command in the plan shape used by this package:
 * `create`/`update`/`delete` are Odoo's Command.create/update/delete and
 * `passthrough` is the command the source appends unchanged.
 */
export type ApplicantSkillCommand =
  | { readonly operation: 'create'; readonly values: ApplicantSkillValues }
  | { readonly operation: 'update'; readonly id: bigint; readonly values: ApplicantSkillValues }
  | { readonly operation: 'delete'; readonly id: bigint }
  | { readonly operation: 'passthrough'; readonly command: readonly unknown[] };

/** The skill columns the mapping reads from one applicant skill row. */
export interface ApplicantSkillLink {
  readonly id: bigint;
  readonly skillId: bigint;
  readonly skillTypeId: bigint;
}

export interface OtherApplicantSkillLink {
  readonly id: bigint;
  readonly skillId: bigint;
}

export interface MapApplicantSkillCommandsValues {
  /** `self.applicant_skill_ids` of the source applicant. */
  readonly sourceSkills: readonly ApplicantSkillLink[];
  /** `other_applicant.applicant_skill_ids` of the target applicant. */
  readonly otherSkills: readonly OtherApplicantSkillLink[];
  readonly commands: readonly ApplicantSkillCommand[];
}

/**
 * `_map_applicant_skill_ids_to_other_applicant_skill_ids` (hr_applicant.py:123-163):
 * applicant-skill record ids are unique per applicant, so a command is
 * remapped through the skill each row points at. An update becomes an update
 * of the target applicant's row for that skill, or a create carrying the
 * source skill/type and the new level. A delete becomes a delete of the
 * target row, or is dropped when the target has no row for that skill. Other
 * commands pass through unchanged.
 *
 * Odoo indexes its dicts directly, so a command that names a row outside the
 * supplied lists raises; this port throws an Error instead of KeyError.
 */
export function mapApplicantSkillCommands(
  values: MapApplicantSkillCommandsValues,
): ApplicantSkillCommand[] {
  const applicantSkills = new Map<bigint, bigint>();
  const applicantSkillsType = new Map<bigint, bigint>();
  for (const skill of values.sourceSkills) {
    applicantSkills.set(skill.id, skill.skillId);
    applicantSkillsType.set(skill.id, skill.skillTypeId);
  }
  const otherApplicantSkills = new Map<bigint, bigint>();
  for (const skill of values.otherSkills) {
    otherApplicantSkills.set(skill.skillId, skill.id);
  }

  const mappedCommands: ApplicantSkillCommand[] = [];
  for (const command of values.commands) {
    if (command.operation === 'update') {
      const skillId = applicantSkills.get(command.id);
      if (skillId === undefined) {
        throw new Error(`applicant skill ${command.id} is not in the source applicant`);
      }
      const otherId = otherApplicantSkills.get(skillId);
      if (otherId !== undefined) {
        mappedCommands.push({ operation: 'update', id: otherId, values: command.values });
      } else {
        const skillTypeId = applicantSkillsType.get(command.id);
        if (skillTypeId === undefined) {
          throw new Error(`applicant skill ${command.id} is not in the source applicant`);
        }
        if (command.values.skillLevelId === undefined) {
          throw new Error('an update command needs skillLevelId to become a create');
        }
        mappedCommands.push({
          operation: 'create',
          values: {
            skillId,
            skillTypeId,
            skillLevelId: command.values.skillLevelId,
          },
        });
      }
    } else if (command.operation === 'delete') {
      const skillId = applicantSkills.get(command.id);
      if (skillId === undefined) {
        throw new Error(`applicant skill ${command.id} is not in the source applicant`);
      }
      const otherId = otherApplicantSkills.get(skillId);
      if (otherId !== undefined) {
        mappedCommands.push({ operation: 'delete', id: otherId });
      }
    } else {
      mappedCommands.push(command);
    }
  }
  return mappedCommands;
}

/** The applicant-skill columns `_get_employee_create_vals` copies. */
export interface EmployeeSkillSource {
  readonly skillId: bigint;
  readonly skillLevelId: bigint;
  readonly skillTypeId: bigint;
}

/** The employee-skill values `_get_employee_create_vals` builds. */
export interface EmployeeSkillCreateValues {
  readonly skillId: bigint;
  readonly skillLevelId: bigint;
  readonly skillTypeId: bigint;
}

/**
 * `_get_employee_create_vals` (hr_applicant.py:107-121) for the skill part:
 * one employee-skill value per applicant skill, in applicant-skill order.
 * Wrapping them in CREATE commands and the rest of the employee values stay
 * in the caller.
 */
export function getEmployeeSkillCreateVals(
  applicantSkills: readonly EmployeeSkillSource[],
): EmployeeSkillCreateValues[] {
  return applicantSkills.map((skill) => ({
    skillId: skill.skillId,
    skillLevelId: skill.skillLevelId,
    skillTypeId: skill.skillTypeId,
  }));
}
