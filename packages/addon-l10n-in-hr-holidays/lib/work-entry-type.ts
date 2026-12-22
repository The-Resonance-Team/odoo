// Pure values of the l10n_in_hr_holidays extensions of hr.work.entry.type.
// Source: odoo-old/addons/l10n_in_hr_holidays/models/hr_work_entry_type.py:9-28
// (pinned 67611077d3ee). The fields themselves are storage: only the policy
// selection and its default are decisions.

import type { SandwichPolicy } from './types';

/** One `l10n_in_sandwich_policy` selection value and its label (hr_work_entry_type.py:14-23). */
export interface SandwichPolicyOption {
  readonly value: SandwichPolicy;
  readonly label: string;
}

/** The `l10n_in_sandwich_policy` selection, in Odoo's order (hr_work_entry_type.py:14-23). */
export const SANDWICH_POLICIES: readonly SandwichPolicyOption[] = [
  { value: 'full', label: 'Weekends and Company holidays' },
  { value: 'weekend', label: 'Weekends Only' },
  { value: 'public_holiday', label: 'Company holidays Only' },
];

/** The field default (hr_work_entry_type.py:22). */
export const DEFAULT_SANDWICH_POLICY: SandwichPolicy = 'full';

/**
 * `work_entry_type_id.l10n_in_sandwich_policy or "full"` as read by
 * `_l10n_in_count_days_by_sandwich_policy` (hr_leave.py:182).
 */
export function sandwichPolicy(value: SandwichPolicy | null | undefined): SandwichPolicy {
  return value || DEFAULT_SANDWICH_POLICY;
}
