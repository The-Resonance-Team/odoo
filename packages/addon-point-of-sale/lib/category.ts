// Pure ports of the pos.category computes and checks of Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/pos_category.py
//   _compute_complete_name :61-67
//   _compute_has_image    :99-101
//   _get_descendants      :103-108
//   _get_parents          :110-116
//   _check_hour           :118-125

import type { CheckResult, OpaqueId } from './common';

export interface CompleteNameInput {
  readonly name: string;
  readonly parentCompleteName?: string | null;
}

/** _compute_complete_name: the parent path and the name, joined with ' / '. */
export function computeCompleteName(input: CompleteNameInput): string {
  return input.parentCompleteName ? `${input.parentCompleteName} / ${input.name}` : input.name;
}

/** _compute_has_image: only the presence of the image is loaded, not the image. */
export function computeHasImage(hasImage512: boolean): boolean {
  return hasImage512;
}

/**
 * _get_descendants: the categories themselves and every child, depth first in
 * child order. Odoo returns a recordset union; the port returns unique ids in
 * first-seen order.
 */
export function getDescendantIds(
  categoryIds: readonly OpaqueId[],
  childIdsByParent: ReadonlyMap<OpaqueId, readonly OpaqueId[]>,
): OpaqueId[] {
  const result: OpaqueId[] = [];
  const seen = new Set<OpaqueId>();
  const visit = (id: OpaqueId): void => {
    if (seen.has(id)) return;
    seen.add(id);
    result.push(id);
    for (const childId of childIdsByParent.get(id) ?? []) visit(childId);
  };
  for (const id of categoryIds) visit(id);
  return result;
}

/**
 * _get_parents: the categories themselves and every parent up to the root, in
 * first-seen order.
 */
export function getParentIds(
  categoryIds: readonly OpaqueId[],
  parentIdByChild: ReadonlyMap<OpaqueId, OpaqueId>,
): OpaqueId[] {
  const result: OpaqueId[] = [];
  const seen = new Set<OpaqueId>();
  for (const id of categoryIds) {
    let current: OpaqueId | undefined = id;
    while (current !== undefined && !seen.has(current)) {
      seen.add(current);
      result.push(current);
      current = parentIdByChild.get(current);
    }
  }
  return result;
}

export interface HourCheckInput {
  readonly hourUntil: number;
  readonly hourAfter: number;
}

export type HourCheckReason = 'until-range' | 'after-range' | 'until-before-after';

/** _check_hour: availability hours stay in 00:00-24:00 and until is after after. */
export function checkCategoryHour(input: HourCheckInput): CheckResult<HourCheckReason> {
  if (input.hourUntil && !(input.hourUntil >= 0 && input.hourUntil <= 24)) {
    return { ok: false, reason: 'until-range' };
  }
  if (input.hourAfter && !(input.hourAfter >= 0 && input.hourAfter <= 24)) {
    return { ok: false, reason: 'after-range' };
  }
  if (input.hourUntil && input.hourAfter && input.hourUntil < input.hourAfter) {
    return { ok: false, reason: 'until-before-after' };
  }
  return { ok: true };
}
