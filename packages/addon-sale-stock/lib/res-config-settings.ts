// Pure port of the Odoo 20 sale_stock extension of res.config.settings.
// Source: odoo-old/addons/sale_stock/models/res_config_settings.py
// (pinned 67611077d3ee). The transient record write stays in the caller.

/**
 * _onchange_use_security_lead (res_config_settings.py:21-23): turning the
 * security lead off resets the lead to zero; turning it on keeps the value.
 */
export function onchangeUseSecurityLead(useSecurityLead: boolean, securityLead: number): number {
  return useSecurityLead ? securityLead : 0;
}
