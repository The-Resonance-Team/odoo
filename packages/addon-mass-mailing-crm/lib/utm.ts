// Pure port of Odoo 20 utm.campaign ab_testing_winner_selection selection_add
// (odoo-old/addons/mass_mailing_crm/models/utm.py:6-8).

/** The selection entry mass_mailing_crm adds to utm.campaign. */
export const CRM_LEAD_COUNT_SELECTION = {
  value: 'crm_lead_count',
  label: 'Leads',
} as const;

/** Value used when a mailing's leads win the A/B test. */
export const CRM_LEAD_COUNT_WINNER_VALUE = 'crm_lead_count';
