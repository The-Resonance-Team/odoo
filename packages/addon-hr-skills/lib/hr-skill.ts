// Pure port of Odoo 20 hr.skill master-data behavior.
// Source: odoo-old/addons/hr_skills/models/hr_skill.py (pinned 67611077d3ee).
// Recordsets, the ORM and translations stay in the caller.

/** `sequence` default (:13). */
export const SKILL_SEQUENCE_DEFAULT = 10;

export interface SkillOrder {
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
 * `_order = "sequence, name"` (:10): ascending sequence, then name.
 * PostgreSQL ASC puts a NULL sequence last; name comparison is code-unit
 * order (the database collation order is not reproduced).
 */
export function compareSkillOrder(a: SkillOrder, b: SkillOrder): number {
  const bySequence = compareSequence(a.sequence, b.sequence);
  if (bySequence !== 0) {
    return bySequence;
  }
  if (a.name === b.name) {
    return 0;
  }
  return a.name < b.name ? -1 : 1;
}

export type SkillDisplayNameValues =
  | { readonly fromSkillDropdown: false; readonly name: string }
  | {
      readonly fromSkillDropdown: true;
      readonly name: string;
      readonly skillTypeName: string;
    };

/**
 * `_compute_display_name` (:17-23): with the `from_skill_dropdown` context
 * the name is "name (type name)"; otherwise the base compute over
 * `_rec_name = name` (odoo/orm/models.py:1503-1519) with
 * Char.convert_to_display_name (odoo/orm/fields.py:1220-1222), which returns
 * False for an empty value.
 */
export function computeSkillDisplayName(values: SkillDisplayNameValues): string | false {
  if (!values.fromSkillDropdown) {
    return values.name ? String(values.name) : false;
  }
  return `${values.name} (${values.skillTypeName})`;
}

/** `color` related `skill_type_id.color` (:15); a NULL type has no color. */
export function computeSkillColor(skillTypeColor: number | null): number | null {
  return skillTypeColor;
}
