// Pure port of the website_crm website extension.
// Source: odoo-old/addons/website_crm/models/website.py (21 lines).
// The fields are storage only; the domain lambda is the pure decision.

export type CrmTeamDomainField = 'use_opportunities' | 'use_leads';

export interface CrmTeamDomainCondition {
  readonly op: 'condition';
  readonly field: CrmTeamDomainField;
  readonly operator: '=';
  readonly value: true;
}

/**
 * _get_crm_default_team_domain (website.py:10-13): a user without the
 * "Leads" group (`crm.group_use_lead`) may only pick teams that use
 * opportunities; a user with it picks teams that use leads.
 */
export function computeCrmDefaultTeamDomain(hasUseLeadGroup: boolean): CrmTeamDomainCondition[] {
  if (hasUseLeadGroup) {
    return [{ op: 'condition', field: 'use_leads', operator: '=', value: true }];
  }
  return [{ op: 'condition', field: 'use_opportunities', operator: '=', value: true }];
}
