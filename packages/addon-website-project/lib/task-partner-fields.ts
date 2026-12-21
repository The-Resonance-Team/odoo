// Pure port of the website_project project.task partner fields.
// Source: odoo-old/addons/website_project/models/project_task.py:7-9

/** The res.partner values the two related fields read. */
export interface TaskPartnerSource {
  readonly name?: string | null;
  /** `partner_id.parent_name`, the commercial entity name. */
  readonly parentName?: string | null;
}

export interface TaskPartnerFieldValues {
  readonly partnerName: string | false;
  readonly partnerCompanyName: string | false;
}

/**
 * `partner_name` and `partner_company_name` (project_task.py:8-9) are related
 * Char fields over `partner_id.name` and `partner_id.parent_name`: an unset
 * partner gives False for both. The writable inverse (readonly=False writes the
 * partner's name) is ORM behavior and is out of scope.
 */
export function computeTaskPartnerFields(
  partner: TaskPartnerSource | null | false,
): TaskPartnerFieldValues {
  if (!partner) return { partnerName: false, partnerCompanyName: false };
  return {
    partnerName: partner.name ?? false,
    partnerCompanyName: partner.parentName ?? false,
  };
}
