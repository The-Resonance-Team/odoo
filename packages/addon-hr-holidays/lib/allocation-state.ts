// Pure ports of Odoo 20 hr.leave.allocation state decisions.
// User groups, access rights and the ORM stay in the caller: they are inputs.
// Source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py
//   _get_next_states_by_state      :1020-1065
//   _check_approval_update        :1236-1293
//   _get_responsible_for_approval :1333-1355

export type AllocationState = 'confirm' | 'refuse' | 'validate1' | 'validate';

export type ValidationType = 'no_validation' | 'hr' | 'manager' | 'both';

export interface NextStatesValues {
  readonly validationType: ValidationType;
  readonly isOfficer: boolean;
  readonly isTimeOffManager: boolean;
}

export type NextStates = Readonly<Record<AllocationState, ReadonlySet<AllocationState>>>;

/**
 * _get_next_states_by_state: the states the current user can move the
 * allocation to, from each state. Officers have wider transitions; time off
 * managers follow the validation type; types without validation are approved
 * directly from confirm.
 */
export function getNextStatesByState(values: NextStatesValues): NextStates {
  const confirm = new Set<AllocationState>();
  const validate1 = new Set<AllocationState>();
  const validate = new Set<AllocationState>();
  const refuse = new Set<AllocationState>();
  const { validationType } = values;

  if (values.isOfficer) {
    if (validationType === 'both') {
      confirm.add('validate1');
      refuse.add('validate1');
    }
    for (const state of ['confirm', 'validate', 'refuse'] as const) validate1.add(state);
    for (const state of ['validate', 'refuse'] as const) confirm.add(state);
    for (const state of ['confirm', 'refuse'] as const) validate.add(state);
    for (const state of ['confirm', 'validate'] as const) refuse.add(state);
  } else if (values.isTimeOffManager) {
    if (validationType !== 'hr') {
      confirm.add('refuse');
      validate.add('refuse');
    }
    if (validationType === 'both') {
      confirm.add('validate1');
      validate1.add('refuse');
    } else if (validationType === 'manager') {
      confirm.add('validate');
      refuse.add('validate');
    }
  }

  if (validationType === 'no_validation') {
    confirm.add('validate');
  }
  return { confirm, validate1, validate, refuse };
}

export interface ResponsibleForApprovalValues {
  readonly validationType: ValidationType;
  readonly state: AllocationState;
  readonly employeeLeaveManagerId?: bigint | null;
  readonly employeeParentUserId?: bigint | null;
  readonly employeeHrResponsibleId?: bigint | null;
}

export interface ResponsibleForApproval {
  readonly userId: bigint | null;
  readonly source: 'leave_manager' | 'parent_user' | 'hr_responsible' | null;
}

/**
 * _get_responsible_for_approval: the user who must approve the allocation in
 * its current state, with the same rules as time off requests.
 */
export function getResponsibleForApproval(
  values: ResponsibleForApprovalValues,
): ResponsibleForApproval {
  if (
    values.validationType === 'manager' ||
    (values.validationType === 'both' && values.state === 'confirm')
  ) {
    if (values.employeeLeaveManagerId) {
      return { userId: values.employeeLeaveManagerId, source: 'leave_manager' };
    }
    if (values.employeeParentUserId) {
      return { userId: values.employeeParentUserId, source: 'parent_user' };
    }
    if (values.employeeHrResponsibleId) {
      return { userId: values.employeeHrResponsibleId, source: 'hr_responsible' };
    }
  } else if (
    values.validationType === 'hr' ||
    (values.validationType === 'both' && values.state === 'validate1')
  ) {
    if (values.employeeHrResponsibleId) {
      return { userId: values.employeeHrResponsibleId, source: 'hr_responsible' };
    }
  }
  return { userId: null, source: null };
}

export interface ApprovalUpdateValues extends NextStatesValues {
  readonly isSuperuser: boolean;
  readonly isAdministrator: boolean;
  readonly currentEmployeeId?: bigint | null;
  readonly employeeId?: bigint | null;
  readonly state: AllocationState;
  readonly targetState: AllocationState;
  /** Whether the user passes the write access check of the access branch. */
  readonly canWrite: boolean;
}

export interface ApprovalUpdateResult {
  readonly allowed: boolean;
  readonly error: string | null;
}

/**
 * _check_approval_update: whether the current user can move the allocation to
 * targetState. The superuser can do everything, an administrator can approve
 * their own allocation, and the error messages follow Odoo's.
 */
export function checkApprovalUpdate(values: ApprovalUpdateValues): ApprovalUpdateResult {
  if (values.isSuperuser) return { allowed: true, error: null };
  const nextStates = getNextStatesByState(values);
  const currentEmployeeId = values.currentEmployeeId ?? null;
  const employeeId = values.employeeId ?? null;
  let error: string | null = null;

  if (values.state === values.targetState) {
    error = "You can't do the same action twice.";
  } else if (
    employeeId === currentEmployeeId &&
    values.validationType !== 'no_validation' &&
    !values.isAdministrator
  ) {
    error = 'Only a time off Administrator can approve/refuse their own requests.';
  } else if (!nextStates[values.state].has(values.targetState)) {
    switch (values.targetState) {
      case 'confirm':
        error = "You can't reset an allocation. Cancel/delete this one and create an other";
        break;
      case 'validate1':
        error = values.isTimeOffManager
          ? "You can't approve a validated allocation."
          : 'Only a Time Off Officer/Manager can approve an allocation.';
        break;
      case 'validate':
        if (!values.isTimeOffManager) {
          error = 'Only a Time Off Officer/Manager can validate an allocation.';
        } else if (values.state === 'refuse') {
          error = "You can't approve this refused allocation.";
        } else {
          error = 'You can only validate an allocation with validation by Time Off Manager.';
        }
        break;
      case 'refuse':
        error = values.isTimeOffManager
          ? "You can't refuse an allocation with validation by Time Off Officer."
          : 'Only a Time Off Officer/Manager can refuse an allocation.';
        break;
      default:
        // Odoo falls back to an access-rights check for any other target.
        if (!values.canWrite) return { allowed: false, error: null };
        break;
    }
  }
  return error ? { allowed: false, error } : { allowed: true, error: null };
}
