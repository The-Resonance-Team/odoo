// Pure port of the crm.lead website form filter.
// Source: odoo-old/addons/website_crm/models/crm_lead.py
//   website_form_input_filter :47-64
// The caller extracts the form data and performs the write; this function only
// decides the values Odoo mutates.

import type { LeadType } from './lead-sort';

export type FormValue = bigint | number | string | boolean | null | undefined;

export interface WebsiteFormInputFilterInput {
  /** The lead values extracted from the form. */
  readonly values: Readonly<Record<string, FormValue>>;
  /** `self.sudo().default_get(['medium_id'])['medium_id']`, false when unset. */
  readonly defaultMediumId: bigint | false;
  /** `env['utm.mixin']._utm_ref('utm.utm_medium_website').id`. */
  readonly websiteMediumId: bigint;
  /** `env.website.crm_default_team_id.id`, false when unset. */
  readonly websiteDefaultTeamId: bigint | false;
  /** `env.website.crm_default_user_id.id`, false when unset. */
  readonly websiteDefaultUserId: bigint | false;
  /** `crm.team.use_leads` of the resolved team; false when there is no team. */
  readonly teamUseLeads: boolean;
  /** `res.groups._is_feature_enabled('crm.group_use_lead')`. */
  readonly useLeadGroupEnabled: boolean;
}

export interface WebsiteFormInputFilterResult {
  /** Odoo's mutated `values` dict: every input key plus the four set below. */
  readonly values: Record<string, FormValue>;
  /** `values['type']`, narrowed. */
  readonly type: LeadType;
}

/**
 * website_form_input_filter (crm_lead.py:47-64):
 * - a `partner_id` key, even when falsy, drops `email_from` and `phone`;
 * - `medium_id` falls back to the lead's default then to the website medium;
 * - `team_id` and `user_id` fall back to the website defaults;
 * - the lead is a `lead` when its team uses leads, otherwise an
 *   `opportunity`; without a team the "Leads" feature group decides.
 * Python's `or` treats 0, '' and False as empty, and the dict is mutated in
 * place; the port returns a new dict and never mutates the input.
 */
export function filterWebsiteFormInputValues(
  input: WebsiteFormInputFilterInput,
): WebsiteFormInputFilterResult {
  const values: Record<string, FormValue> = { ...input.values };
  if ('partner_id' in values) {
    delete values.email_from;
    delete values.phone;
  }

  values.medium_id = values.medium_id || input.defaultMediumId || input.websiteMediumId;
  values.team_id = values.team_id || input.websiteDefaultTeamId;
  values.user_id = values.user_id || input.websiteDefaultUserId;

  const type: LeadType = values.team_id
    ? input.teamUseLeads
      ? 'lead'
      : 'opportunity'
    : input.useLeadGroupEnabled
      ? 'lead'
      : 'opportunity';
  values.type = type;
  return { values, type };
}
