// Pure ports of the hr.employee manager-chain computes.
// Source: odoo-old/addons/hr/models/hr_employee.py:763-816 and :1237-1245.
// Odoo cases: odoo-old/addons/hr/tests/test_hr_org_chart.py
// (test_indirect_subordinates, test_is_subordinate).

export interface CoachValues {
  /** hr.version.parent_id, the employee's manager. */
  readonly parentId: bigint | null;
  /** hr.version._origin.parent_id, null for a new record. */
  readonly originParentId: bigint | null;
  /** The current coach_id. */
  readonly coachId: bigint | null;
}

/**
 * _compute_coach (hr_employee.py:1237-1245): a manager becomes the coach when
 * there is none, or when the coach was the previous manager; an empty coach
 * with no manager is cleared. A coach set to anything else is kept.
 */
export function computeCoach(values: CoachValues): bigint | null {
  if (
    values.parentId !== null &&
    (values.coachId === values.originParentId || values.coachId === null)
  ) {
    return values.parentId;
  }
  if (values.coachId === null) return null;
  return values.coachId;
}

export interface ChildCountValues {
  /** The employee being computed. */
  readonly employeeId: bigint;
  /** employee._origin id, null for a new (unsaved) record. */
  readonly originId: bigint | null;
  /** hr.employee._read_group([('parent_id', 'in', ids)], ['parent_id'], ['id:count']). */
  readonly childCountByParentId: ReadonlyMap<bigint, number>;
}

/**
 * _compute_child_count (hr_employee.py:763-772): the direct-child count of
 * the employee's origin record, zero when the group-by has no entry (a new
 * record's origin is empty). The read group query is the caller's.
 */
export function computeChildCount(values: ChildCountValues): number {
  if (values.originId === null) return 0;
  return values.childCountByParentId.get(values.originId) ?? 0;
}

export interface IsSubordinateValues {
  readonly employeeId: bigint;
  /** self.env.user.employee_id.subordinate_ids. */
  readonly userSubordinateIds: readonly bigint[];
}

/**
 * _compute_is_subordinate (hr_employee.py:775-781): whether the employee is
 * among the current user's direct or indirect subordinates.
 */
export function computeIsSubordinate(values: IsSubordinateValues): boolean {
  return values.userSubordinateIds.includes(values.employeeId);
}

export interface SubordinatesInput {
  readonly employeeIds: readonly bigint[];
  /** hr.employee.child_ids per parent: active direct children only. */
  readonly childIdsByParentId: ReadonlyMap<bigint, readonly bigint[]>;
  /** Employees already visited, used by the recursion. */
  readonly parents?: readonly bigint[];
}

/**
 * _get_subordinates (hr_employee.py:789-810): every direct and indirect
 * subordinate through child_ids. Employees already in parents or in the
 * starting set are never returned, so a cycle in the hierarchy terminates.
 * Only active children are followed (the child_ids domain); the caller builds
 * childIdsByParentId from that field. Odoo returns a recordset ordered by the
 * employee _order; this port returns ids ascending, and the set is the
 * contract, not the order.
 */
export function getSubordinates(input: SubordinatesInput): bigint[] {
  const visited = new Set<bigint>(input.parents ?? []);
  for (const id of input.employeeIds) visited.add(id);
  const direct: bigint[] = [];
  const seen = new Set<bigint>();
  for (const id of input.employeeIds) {
    for (const childId of input.childIdsByParentId.get(id) ?? []) {
      if (visited.has(childId) || seen.has(childId)) continue;
      seen.add(childId);
      direct.push(childId);
    }
  }
  const indirect =
    direct.length > 0
      ? getSubordinates({
          employeeIds: direct,
          childIdsByParentId: input.childIdsByParentId,
          parents: [...visited],
        })
      : [];
  return [...new Set([...indirect, ...direct])].sort((left, right) =>
    left < right ? -1 : left > right ? 1 : 0,
  );
}

export interface SubordinatesResult {
  readonly subordinateIds: bigint[];
  readonly childAllCount: number;
}

/**
 * _compute_subordinates (hr_employee.py:812-816): all subordinates of one
 * employee and their count.
 */
export function computeSubordinates(input: {
  readonly employeeId: bigint;
  readonly childIdsByParentId: ReadonlyMap<bigint, readonly bigint[]>;
}): SubordinatesResult {
  const subordinateIds = getSubordinates({
    employeeIds: [input.employeeId],
    childIdsByParentId: input.childIdsByParentId,
  });
  return { subordinateIds, childAllCount: subordinateIds.length };
}
