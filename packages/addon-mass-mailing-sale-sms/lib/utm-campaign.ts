// Pure port of the mass_mailing_sale_sms utm.campaign extension.
// Source: odoo-old/addons/mass_mailing_sale_sms/models/utm.py (pinned
// 67611077d3ee)
//   ab_testing_sms_winner_selection selection_add :12-15
// The field is a selection extension on utm.campaign (defined by
// mass_mailing_sms, utm_campaign.py:27-30); this addon adds the sale
// winners. Field storage and the ORM selection are out of scope.

/** A selection option as Odoo stores it: [technical value, label]. */
export type SelectionOption = readonly [string, string];

/**
 * `ab_testing_sms_winner_selection` selection_add (utm.py:12-15): the sale
 * winners added to the SMS A/B testing winner selection. Order matches Odoo.
 */
export const AB_TESTING_SMS_WINNER_SELECTION_SALE_ADDITIONS: readonly SelectionOption[] = [
  ['sale_quotation_count', 'Quotations'],
  ['sale_invoiced_amount', 'Revenues'],
];
