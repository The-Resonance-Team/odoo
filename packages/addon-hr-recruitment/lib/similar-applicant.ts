// The hr.applicant values the similar-applicant searches compare.
// Source: odoo-old/addons/hr_recruitment/models/hr_applicant.py (pinned
// 67611077d3ee), _get_similar_applicants_domain :322-350.

/** The three match fields of `_get_similar_applicants_domain`. */
export interface SimilarApplicantValues {
  /** `email_normalized`, inherited via mail.thread.blacklist. */
  readonly emailNormalized: string | null;
  /** `partner_phone_sanitized`. */
  readonly partnerPhoneSanitized: string | null;
  /** `linkedin_profile`. */
  readonly linkedinProfile: string | null;
}
