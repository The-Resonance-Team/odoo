// Pure port of the mass_mailing_crm_sms utm.campaign extension.
// Source: odoo-old/addons/mass_mailing_crm_sms/models/utm.py (pinned
// 67611077d3ee): UtmCampaign.ab_testing_sms_winner_selection :11-12.
// The field is a selection_add on utm.campaign (defined by mass_mailing_sms on
// utm_campaign.py as [('manual', 'Manual'), ('clicks_ratio', 'Highest Click Rate')]);
// this addon adds the CRM lead winner option. ORM field wiring is the caller's.

export type SmsWinnerSelection = readonly [string, string];

/** The selection option mass_mailing_crm_sms adds (:12). */
export const AB_TESTING_SMS_WINNER_CRM_LEAD_COUNT: SmsWinnerSelection = [
  'crm_lead_count',
  'Leads',
] as const;

/**
 * Apply the mass_mailing_crm_sms selection_add (:12): append the CRM lead
 * count option to an SMS winner selection when it is not already present by
 * value. Returns a new array and preserves the base order.
 */
export function extendAbTestingSmsWinnerSelection(
  base: readonly SmsWinnerSelection[],
): SmsWinnerSelection[] {
  const value = AB_TESTING_SMS_WINNER_CRM_LEAD_COUNT[0];
  if (base.some((option) => option[0] === value)) {
    return base.map((option) => [option[0], option[1]] as SmsWinnerSelection);
  }
  return [
    ...base.map((option) => [option[0], option[1]] as SmsWinnerSelection),
    [AB_TESTING_SMS_WINNER_CRM_LEAD_COUNT[0], AB_TESTING_SMS_WINNER_CRM_LEAD_COUNT[1]],
  ];
}
