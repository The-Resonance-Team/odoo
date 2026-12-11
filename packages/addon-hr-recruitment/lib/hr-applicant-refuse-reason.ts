// Pure port of Odoo 20 hr.applicant.refuse.reason field behavior.
// Source: odoo-old/addons/hr_recruitment/models/hr_applicant_refuse_reason.py
// (pinned 67611077d3ee). Recordsets and mail stay in the caller.

/** `sequence` default (:12). */
export const REFUSE_REASON_DEFAULT_SEQUENCE = 10;

/** `active` default (:15). */
export const REFUSE_REASON_DEFAULT_ACTIVE = true;

export interface TemplateModelDomain {
  readonly field: 'model';
  readonly operator: '=';
  readonly value: 'hr.applicant';
}

/**
 * `template_id` domain (:14): `[('model', '=', 'hr.applicant')]`, the email
 * template must target applicants.
 */
export function getRefuseReasonTemplateDomain(): TemplateModelDomain {
  return { field: 'model', operator: '=', value: 'hr.applicant' };
}

export interface RefuseReasonTemplateLink {
  readonly templateId: bigint | null;
  readonly templateActive: boolean;
}

/**
 * The refuse reason template link. `template_id` (:14) is linked by the
 * refuse wizard only while the template is active
 * (wizard/applicant_refuse_reason.py:92-98); an archived template is dropped.
 * Odoo case: `test_default_template_applicant_refuse_reason_when_archived`
 * (tests/test_recruitment.py:631-658).
 */
export function resolveRefuseReasonTemplate(link: RefuseReasonTemplateLink): bigint | null {
  return link.templateId != null && link.templateActive ? link.templateId : null;
}
