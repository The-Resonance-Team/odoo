// Pure port of the crm_sms SMS template record rule.
// Source: odoo-old/addons/crm_sms/security/ir.access.csv (pinned
// 67611077d3ee), line 3:
//   ir_rule_sms_template_sale_manager,...,sms.template,
//   sales_team.group_sale_manager,cud,
//   "[('model_id.model', 'in', ('crm.lead', 'res.partner'))]"
// The group and the operation are ACL wiring; the port keeps the domain
// decision: which template models a sale manager may write.

import type { Domain } from '@odoo/addon-sms';

/** The `model_id.model` values the record rule allows (:3). */
export const CRM_SMS_TEMPLATE_MODELS = ['crm.lead', 'res.partner'] as const;

/** One template model the record rule allows. */
export type CrmSmsTemplateModel = (typeof CRM_SMS_TEMPLATE_MODELS)[number];

/**
 * The record rule domain (:3): templates whose model is a lead or a partner.
 * Each call returns a fresh domain, like Odoo parses the stored literal.
 */
export function buildCrmSmsTemplateAccessDomain(): Domain {
  return [['model_id.model', 'in', [...CRM_SMS_TEMPLATE_MODELS]]];
}

/**
 * Whether a template model is one the rule allows (:3). Odoo matches
 * `model_id.model`, a Char; an unset model is empty and matches nothing.
 */
export function isCrmSmsTemplateTargetModel(
  model: string | null | undefined,
): model is CrmSmsTemplateModel {
  return model === 'crm.lead' || model === 'res.partner';
}
