// Pure port of the JS side of Odoo 20 sales_team crm_team_form controller.
// Source: odoo-old/addons/sales_team/static/src/js/crm_team_form.js (pinned 67611077d3ee).

/** beforeExecuteActionButton guard for crm_team_activate_multi_membership. */
export function canExecuteActivateMultiMembership(hasSaleManagerGroup: boolean): boolean {
  return hasSaleManagerGroup;
}

export const ACTIVATE_MULTI_MEMBERSHIP_ACTION = 'crm_team_activate_multi_membership';
export const MEMBERSHIP_MULTI_CONFIG_KEY = 'sales_team.membership_multi';
