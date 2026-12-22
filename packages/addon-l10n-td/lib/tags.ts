import type { TdTax } from './types';

/**
 * Distinct tax tag names declared by the repartition lines of `taxes`, in
 * first-seen order. Odoo creates the account.account.tag records from these
 * same repartition-line tag ids while loading a chart template
 * (account/models/chart_template.py).
 */
export function taxTagNames(taxes: readonly TdTax[]): readonly string[] {
  const names: string[] = [];
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      for (const tag of line.tagNames) {
        if (!names.includes(tag)) names.push(tag);
      }
    }
  }
  return names;
}
