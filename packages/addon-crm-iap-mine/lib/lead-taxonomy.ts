// Pure ports of the crm.iap.lead.industry, industry.division, role and
// seniority display names and unique-name constraints.
// Source: odoo-old/addons/crm_iap_mine/models/crm_iap_lead_industry.py,
// crm_iap_lead_industry_division.py, crm_iap_lead_role.py and
// crm_iap_lead_seniority.py. The SQL constraints and stored fields stay in the
// storage layer.

import { pythonTitle, textwrapShorten } from './text';

export const INDUSTRY_NAME_UNIQUE_MESSAGE = 'Industry name already exists!';
export const INDUSTRY_DIVISION_NAME_UNIQUE_MESSAGE = 'Industry Division already exists!';
export const ROLE_NAME_UNIQUE_MESSAGE = 'Role name already exists!';
export const SENIORITY_NAME_UNIQUE_MESSAGE = 'Name already exists!';

/**
 * A `unique (name)` constraint as a pure check: the constraint message when
 * the name is already taken, otherwise null. Odoo raises it from the SQL
 * constraint; the caller decides what to do with it.
 */
export function uniqueNameViolation(
  name: string,
  existingNames: readonly string[],
  message: string,
): string | null {
  return existingNames.includes(name) ? message : null;
}

export interface IndustryDisplayNameInput {
  readonly name: string;
  readonly divisionName: string;
  /** `formatted_display_name` in the context. */
  readonly formatted?: boolean;
}

/**
 * `crm.iap.lead.industry._compute_display_name` (crm_iap_lead_industry.py:34-42):
 * the plain name, or two shortened names with the tab/dash separator when the
 * context asks for a formatted display name.
 */
export function computeIndustryDisplayName(input: IndustryDisplayNameInput): string {
  if (!input.formatted) {
    return input.name;
  }
  const shortIndustryName = textwrapShorten(input.name, 40, '...');
  const shortDivisionName = textwrapShorten(input.divisionName, 40, '...');
  return `${shortIndustryName} \t--${shortDivisionName}--`;
}

/**
 * `crm.iap.lead.role._compute_display_name` (crm_iap_lead_role.py:21-23):
 * underscores become spaces and Python title case is applied.
 */
export function computeRoleDisplayName(name: string | null | undefined): string {
  return pythonTitle((name ?? '').replaceAll('_', ' '));
}

/**
 * `crm.iap.lead.seniority._compute_display_name` (crm_iap_lead_seniority.py:21-23).
 */
export function computeSeniorityDisplayName(name: string | null | undefined): string {
  return pythonTitle((name ?? '').replaceAll('_', ' '));
}
