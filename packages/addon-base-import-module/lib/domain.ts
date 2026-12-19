import { UserError } from './errors';

/** One leaf condition of an Odoo domain, as `Domain.iter_conditions` yields it. */
export interface ModuleTypeCondition {
  fieldExpr: string;
  operator: string;
  value: unknown;
}

function pythonLength(value: unknown): number | null {
  if (typeof value === 'string' || Array.isArray(value)) {
    return value.length;
  }
  if (value !== null && typeof value === 'object') {
    return Object.keys(value).length;
  }
  return null;
}

function pythonContains(value: unknown, item: string): boolean {
  if (typeof value === 'string') {
    return value.includes(item);
  }
  if (Array.isArray(value)) {
    return value.includes(item);
  }
  if (value !== null && typeof value === 'object') {
    return Object.hasOwn(value, item);
  }
  return false;
}

/**
 * Port of `_domain_asks_for_industries`
 * (addons/base_import_module/models/ir_module.py:713-725).
 *
 * Only leaf conditions are needed: the caller flattens the domain like
 * `Domain.iter_conditions` does. A `module_type` condition equal to
 * `industries`, or an `in` condition over a single value containing it,
 * asks for industries; any other operator raises a UserError.
 */
export function domainAsksForIndustries(conditions: readonly ModuleTypeCondition[]): boolean {
  for (const condition of conditions) {
    if (condition.fieldExpr !== 'module_type') {
      continue;
    }
    if (condition.operator === '=') {
      if (condition.value === 'industries') {
        return true;
      }
    } else if (condition.operator === 'in' && pythonLength(condition.value) === 1) {
      if (pythonContains(condition.value, 'industries')) {
        return true;
      }
    } else {
      throw new UserError(`Unsupported domain condition ${JSON.stringify(condition)}`);
    }
  }
  return false;
}
