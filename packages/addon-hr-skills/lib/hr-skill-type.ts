// Pure port of Odoo 20 hr.skill.type master-data behavior.
// Source: odoo-old/addons/hr_skills/models/hr_skill_type.py (pinned
// 67611077d3ee). Recordsets, the ORM, translations and DML stay in the
// caller: these functions only decide a value or return the message Odoo
// would raise.

/** `active` default (:17). */
export const SKILL_TYPE_ACTIVE_DEFAULT = true;

/** `randint(1, 11)` bounds (:14-15), both included. */
export const SKILL_TYPE_COLOR_MIN = 1;
export const SKILL_TYPE_COLOR_MAX = 11;

/**
 * `_get_default_color` (:14-15) draws `randint(1, 11)`, with the random
 * source as an input: `random` is a uniform draw in [0, 1) and the result is
 * the integer `randint(1, 11)` would return for it.
 */
export function computeSkillTypeDefaultColor(random: number): number {
  const span = SKILL_TYPE_COLOR_MAX - SKILL_TYPE_COLOR_MIN + 1;
  return SKILL_TYPE_COLOR_MIN + Math.floor(random * span);
}

export interface SkillTypeOrder {
  /** `sequence`; the column is nullable in the rewrite. */
  readonly sequence: number | null;
  /** `name` (required, translated); the resolved name. */
  readonly name: string;
}

function compareSequence(a: number | null, b: number | null): number {
  if (a === b) {
    return 0;
  }
  // PostgreSQL ASC puts NULL last; the Odoo _order does not override it.
  if (a === null) {
    return 1;
  }
  if (b === null) {
    return -1;
  }
  return a < b ? -1 : 1;
}

/**
 * `_order = "sequence, name"` (:12): ascending sequence, then name.
 * PostgreSQL ASC puts a NULL sequence last. Name comparison is code-unit
 * order on the resolved name; the database collation order is not reproduced
 * (docs/diff/hr-skills-master.md).
 */
export function compareSkillTypeOrder(a: SkillTypeOrder, b: SkillTypeOrder): number {
  const bySequence = compareSequence(a.sequence, b.sequence);
  if (bySequence !== 0) {
    return bySequence;
  }
  if (a.name === b.name) {
    return 0;
  }
  return a.name < b.name ? -1 : 1;
}

export interface SkillTypeDisplayNameValues {
  readonly name: string;
  readonly isCertification: boolean;
}

/**
 * `_compute_display_name` (:37-42): a certification type appends the
 * military medal (U+1F396) to its name; any other type shows its name.
 */
export function computeSkillTypeDisplayName(values: SkillTypeDisplayNameValues): string {
  return values.isCertification ? `${values.name}\u{1F396}` : values.name;
}

/**
 * `_compute_levels_count` (:44-52): levels linked to one skill type.
 * `levelCountBySkillType` is the `_read_group` aggregate keyed by skill type
 * id; a type without a row counts 0.
 */
export function computeLevelsCount(
  skillTypeId: bigint,
  levelCountBySkillType: ReadonlyMap<bigint, number>,
): number {
  return levelCountBySkillType.get(skillTypeId) ?? 0;
}

export interface SkillTypeContent {
  readonly name: string;
  readonly skillCount: number;
  readonly levelCount: number;
}

/**
 * `_check_no_null_skill_or_skill_level` (:26-35): every skill type needs at
 * least one skill and one level. Returns the message Odoo raises, listing each
 * incorrect type name on its own line, or null.
 */
export function checkSkillTypeContent(types: Iterable<SkillTypeContent>): string | null {
  const incorrect: string[] = [];
  for (const type of types) {
    if (type.skillCount === 0 || type.levelCount === 0) {
      incorrect.push(type.name);
    }
  }
  if (incorrect.length === 0) {
    return null;
  }
  return `The following skills type must contain at least one skill and one level: ${incorrect.join('\n')}`;
}

export interface SkillTypeLevelDefault {
  readonly id: bigint;
  readonly technicalIsNewDefault: boolean;
}

export interface SkillTypeLevelOnchangePlan {
  /** The level whose `technical_is_new_default` became true. */
  readonly newDefaultLevelId: bigint;
  /** `(skill_level_ids - level).write({'default_level': False})`. */
  readonly clearedLevelIds: readonly bigint[];
}

/**
 * `_onchange_skill_level_ids` (:54-61): the first level flagged
 * `technical_is_new_default` becomes the only default of its type; every
 * other level is cleared. The caller also resets the level's technical flag
 * (`level.technical_is_new_default = False`).
 */
export function planSkillTypeLevelOnchange(
  levels: readonly SkillTypeLevelDefault[],
): SkillTypeLevelOnchangePlan | null {
  for (const level of levels) {
    if (level.technicalIsNewDefault) {
      return {
        newDefaultLevelId: level.id,
        clearedLevelIds: levels.filter((other) => other.id !== level.id).map((other) => other.id),
      };
    }
  }
  return null;
}

export interface SkillCreateCommand {
  readonly operation: 'create';
  readonly values: { readonly name: string };
}

export interface SkillTypeCopyPlan {
  /** The super copy values with `color` reset to 0 (:69). */
  readonly values: Readonly<Record<string, unknown>>;
  /** `Command.create({"name": skill.name})` per skill (:70); `skill_ids` is replaced. */
  readonly skillIds: readonly SkillCreateCommand[];
}

/**
 * `copy_data` (:63-72): a copied skill type resets its color to 0 and copies
 * its skills as create commands carrying only their name. `values` is the
 * super copy result; the caller assigns `skillIds` to `skill_ids`.
 */
export function planSkillTypeCopy(
  values: Readonly<Record<string, unknown>>,
  skillNames: readonly string[],
): SkillTypeCopyPlan {
  return {
    values: { ...values, color: 0 },
    skillIds: skillNames.map((name) => ({ operation: 'create' as const, values: { name } })),
  };
}
