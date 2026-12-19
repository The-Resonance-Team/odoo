// Pure ports of the goal definition checks of Odoo 20 gamification.
// Source: odoo-old/addons/gamification/models/gamification_goal_definition.py
//   DOMAIN_TEMPLATE        :7
//   _check_computation_mode :66-82
//   _compute_full_suffix   :84-93
//
// The domain evaluation and the model registry checks (:95-136) need the
// Python evaluator and the ORM registry, so they are out of scope; this file
// keeps the field domain template they build.

/** The field domain template (gamification_goal_definition.py:7). */
export const DOMAIN_TEMPLATE =
  "[('store', '=', True), '|', ('model_id', '=', model_id), ('model_id', 'in', model_inherited_ids)%s]";

/** The field domain with a type filter, e.g. `('ttype', 'in', ('integer', 'float', 'monetary'))`. */
export function buildFieldDomain(ttypes: readonly string[]): string {
  const tuple = ttypes.map((ttype) => `'${ttype}'`).join(', ');
  return DOMAIN_TEMPLATE.replace('%s', `, ('ttype', 'in', (${tuple}))`);
}

/** The field types a sum can be computed on (:66-82). */
export function isSumSupportedTtype(ttype: string): boolean {
  return ttype === 'integer' || ttype === 'float' || ttype === 'monetary';
}

export type ComputationModeError =
  | { readonly kind: 'missing_field'; readonly definitionName: string }
  | {
      readonly kind: 'non_numeric_field';
      readonly definitionName: string;
      readonly fieldName: string;
      readonly ttype: string;
    };

export interface GoalDefinitionCheckInput {
  readonly name: string;
  readonly computationMode: 'manually' | 'count' | 'sum' | 'python';
  /** `field_id`, with its technical type. */
  readonly field?: { readonly name: string; readonly ttype: string } | false;
}

/**
 * _check_computation_mode (gamification_goal_definition.py:66-82): only a sum
 * goal is checked, it needs a field, and the field must be numeric. Odoo
 * raises one ValidationError with the messages joined; the caller renders
 * the descriptors.
 */
export function validateComputationMode(
  definitions: readonly GoalDefinitionCheckInput[],
): ComputationModeError[] {
  const errors: ComputationModeError[] = [];
  for (const definition of definitions) {
    if (definition.computationMode !== 'sum') {
      continue;
    }
    if (!definition.field) {
      errors.push({ kind: 'missing_field', definitionName: definition.name });
      continue;
    }
    if (!isSumSupportedTtype(definition.field.ttype)) {
      errors.push({
        kind: 'non_numeric_field',
        definitionName: definition.name,
        fieldName: definition.field.name,
        ttype: definition.field.ttype,
      });
    }
  }
  return errors;
}

/**
 * _compute_full_suffix (gamification_goal_definition.py:84-93): the currency
 * symbol (or the generic currency sign) and the suffix joined by a space,
 * omitting the empty parts.
 */
export function computeFullSuffix(
  monetary: boolean,
  suffix: string | false,
  currencySymbol: string | false,
): string {
  const items: string[] = [];
  if (monetary) {
    items.push(currencySymbol || '¤');
  }
  if (suffix) {
    items.push(suffix);
  }
  return items.join(' ');
}
