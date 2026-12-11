// Pure ports of the hr_maintenance extension of maintenance.equipment.
// Source: odoo-old/addons/hr_maintenance/models/equipment.py (pinned
// 67611077d3ee)
//   _compute_is_assigned              :18-22
//   _track_log_get_default_subtype    :54-58
//   _get_assign_fields                :60-61
//   _get_owner_methods_by_equipment_assign_to :63-69
//   _get_assignment_handlers_by_equipment_assign_to :71-83
//   _search_is_assigned               :85-92
// The create/write subscriptions and the ORM stay in the caller.

/** `_get_assign_fields` (:60-61): the base fields plus employee and department. */
export function getAssignFields(baseFields: readonly string[]): readonly string[] {
  return [...baseFields, 'employee_id', 'department_id'];
}

/**
 * `_compute_is_assigned` (:18-22) as overridden here: `any(equipment[field]
 * for field in assign_fields)` over the HR assign fields, so a set employee or
 * department marks the equipment assigned (the base owner is not in the list
 * after the override).
 */
export function computeIsAssignedFromFields(fieldValues: readonly unknown[]): boolean {
  return fieldValues.some((value) => Boolean(value));
}

export interface OwnerMethodValues {
  readonly equipmentAssignTo: string | null;
  /** `owner_user_id`, the base value of the unset selection. */
  readonly ownerUserId: bigint | null;
  readonly employeeUserId: bigint | null;
  readonly departmentManagerUserId: bigint | null;
  readonly currentUserId: bigint;
}

/**
 * `_get_owner_methods_by_equipment_assign_to` (:63-69) plus the base dict and
 * `_compute_owner` (maintenance.py:172-180): the selected assign-to chooses
 * the owner; employee and department fall back to the current user, an unset
 * selection keeps the stored owner, and an unknown value takes the current
 * user.
 */
export function computeOwnerUserId(values: OwnerMethodValues): bigint | null {
  switch (values.equipmentAssignTo) {
    case null:
      // No owner method for an unset selection keeps the stored owner,
      // even an empty one (maintenance.py:172-180).
      return values.ownerUserId;
    case 'other':
      return values.currentUserId;
    case 'employee':
      return values.employeeUserId ?? values.currentUserId;
    case 'department':
      return values.departmentManagerUserId ?? values.currentUserId;
    default:
      return values.currentUserId;
  }
}

export interface AssignmentHandlerValues {
  readonly equipmentAssignTo: string | null;
  /** The equipment's assign field values by field name. */
  readonly assignFieldValues: Readonly<Record<string, unknown>>;
}

/**
 * `_get_assignment_handlers_by_equipment_assign_to` (:71-83) with the base
 * handler (maintenance.py:167-170): the employee handler keeps only
 * `employee_id`, the department handler only `department_id` (the others go
 * to False), and the base handler keeps every assign field that is set.
 * `assign_date` is stamped by the caller (:191).
 */
export function computeAssignmentHandlerValues(
  values: AssignmentHandlerValues,
): Record<string, unknown> {
  // An unset selection has no handler, so no field is touched.
  if (values.equipmentAssignTo === null) return {};
  const kept =
    values.equipmentAssignTo === 'employee'
      ? 'employee_id'
      : values.equipmentAssignTo === 'department'
        ? 'department_id'
        : null;
  const result: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(values.assignFieldValues)) {
    result[field] = kept === null ? value || false : field === kept ? value : false;
  }
  return result;
}

export interface TrackLogSubtypeValues {
  readonly trackInitValues: readonly string[];
  readonly employeeId: bigint | null;
  readonly departmentId: bigint | null;
  readonly assignSubtypeId: bigint;
  readonly defaultSubtypeId: bigint | null;
}

/**
 * `_track_log_get_default_subtype` (:54-58): an employee or department change
 * on an assigned equipment uses the assignment subtype; otherwise the mail
 * thread default is used.
 */
export function getTrackLogDefaultSubtypeId(values: TrackLogSubtypeValues): bigint | null {
  const tracksEmployee = values.trackInitValues.includes('employee_id') && values.employeeId;
  const tracksDepartment = values.trackInitValues.includes('department_id') && values.departmentId;
  return tracksEmployee || tracksDepartment ? values.assignSubtypeId : values.defaultSubtypeId;
}

/** One domain element: the '|' prefix operator or a leaf. */
export type AssignDomainElement = '|' | readonly [string, string, false];

/**
 * `_search_is_assigned` (:85-92): only '=' and '!=' over a boolean are
 * supported; assigned is the OR of the assign fields set, unassigned their
 * AND. Null is Odoo's NotImplemented.
 */
export function searchIsAssignedDomain(
  operator: string,
  value: boolean,
  assignFields: readonly string[],
): readonly AssignDomainElement[] | null {
  if ((operator !== '=' && operator !== '!=') || (value !== true && value !== false)) return null;
  const assigned = (operator === '=') === value;
  const leaves = assignFields.map((field) => [field, assigned ? '!=' : '=', false] as const);
  if (!assigned) return leaves;
  // Domain.OR folds right: '|', a, '|', b, c.
  function or(items: readonly (readonly [string, string, false])[]): AssignDomainElement[] {
    if (items.length <= 1) return [...items];
    return ['|', items[0], ...or(items.slice(1))];
  }
  return or(leaves);
}
