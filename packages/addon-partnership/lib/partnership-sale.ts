// Pure port of the `sale.order` extension of the Odoo 20 `partnership`
// addon: the assigned-grade compute, the uniqueness constraint and the
// post-confirmation assignment plan. Confirmation and writes stay with the
// caller.
//
// Source: odoo-old/addons/partnership/models/sale_order.py:12-36

import { PARTNERSHIP_SERVICE_TRACKING } from './partnership-product';

/** One order line as the compute and constraint read it. */
export interface PartnershipOrderLine {
  readonly serviceTracking: string;
  readonly gradeId: number | null;
}

/**
 * `_compute_partnership` (:21-25):
 * `order_line.filtered(service_tracking == 'partnership').mapped('product_id.grade_id')[:1]`.
 * `mapped` drops empty many2one values, so a partnership line without a
 * grade does not hide a later graded one.
 */
export function computeAssignedGradeId(lines: readonly PartnershipOrderLine[]): number | null {
  for (const line of lines) {
    if (line.serviceTracking === PARTNERSHIP_SERVICE_TRACKING && line.gradeId) {
      return line.gradeId;
    }
  }
  return null;
}

/** `set(order_line.mapped('product_id.grade_id'))` as a first-seen list (:15). */
export function assignedGradeIds(lines: readonly PartnershipOrderLine[]): number[] {
  const grades = new Set<number>();
  for (const line of lines) {
    if (line.gradeId) {
      grades.add(line.gradeId);
    }
  }
  return [...grades];
}

/** The ValidationError message (:16-19), English source text. */
export function assignedGradeConflictMessage(saleOrderName: string): string {
  return `You cannot confirm Sale Order ${saleOrderName} because there are products assigning different grades.`;
}

export type AssignedGradeCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly message: string };

/**
 * `_constraint_unique_assigned_grade` (:12-19): more than one distinct grade
 * on the order lines is an error. The caller raises ValidationError.
 */
export function validateUniqueAssignedGrade(
  saleOrderName: string,
  lines: readonly PartnershipOrderLine[],
): AssignedGradeCheck {
  if (assignedGradeIds(lines).length > 1) {
    return { ok: false, message: assignedGradeConflictMessage(saleOrderName) };
  }
  return { ok: true };
}

/** The write `_add_partnership` performs on the commercial partner (:32-36). */
export interface PartnershipAssignment {
  readonly partnerGradeId: number;
}

/**
 * `_add_partnership` (:32-36): no assigned grade is a no-op, otherwise the
 * partner's grade becomes the assigned one.
 */
export function planPartnershipAssignment(
  assignedGradeId: number | null,
): PartnershipAssignment | null {
  if (!assignedGradeId) {
    return null;
  }
  return { partnerGradeId: assignedGradeId };
}
