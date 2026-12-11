// Pure port of the hr.applicant application-status compute.
// Source: odoo-old/addons/hr_recruitment/models/hr_applicant.py (pinned
// 67611077d3ee), _compute_application_status :512-522.

/** The `application_status` selection, in Odoo's declaration order. */
export type ApplicationStatus = 'ongoing' | 'hired' | 'refused' | 'archived';

export interface ApplicationStatusValues {
  readonly refuseReasonId: bigint | null;
  readonly active: boolean;
  readonly dateClosed: Date | null;
}

/**
 * `_compute_application_status` (:512-522): a refuse reason wins, then an
 * archived record, then a hire date, else ongoing.
 */
export function computeApplicationStatus(values: ApplicationStatusValues): ApplicationStatus {
  if (values.refuseReasonId != null) return 'refused';
  if (!values.active) return 'archived';
  if (values.dateClosed) return 'hired';
  return 'ongoing';
}
