// Pure parts of the hr_presence manual presence actions.
// Source: odoo-old/addons/hr_presence/models/hr_employee.py (pinned 67611077d3ee)
//   _action_set_manual_presence :80-86
//   action_set_present          :88-89
//   action_set_absent           :91-92

/** The values `_action_set_manual_presence` writes. */
export interface ManualPresenceValues {
  readonly manuallySetPresent: boolean;
  readonly manuallySetPresence: true;
}

/**
 * `_action_set_manual_presence` access check (:81-82): only the HR manager
 * group may set a manual presence. Returns Odoo's English message, or null
 * when the action is allowed.
 */
export function checkManualPresenceAccess(hasHrManagerGroup: boolean): string | null {
  if (hasHrManagerGroup) {
    return null;
  }
  return "You don't have the right to do this. Please contact an Administrator.";
}

/**
 * The write values of `_action_set_manual_presence` (:83-86), shared by
 * `action_set_present` (true) and `action_set_absent` (false).
 */
export function manualPresenceValues(present: boolean): ManualPresenceValues {
  return { manuallySetPresent: present, manuallySetPresence: true };
}
