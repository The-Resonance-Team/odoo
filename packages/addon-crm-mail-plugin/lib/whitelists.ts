// Pure port of crm_mail_plugin's whitelist extensions.
// Source: odoo-old/addons/crm_mail_plugin/controllers/mail_plugin.py
//   _mail_models_access_whitelist :76-80
//   _translation_modules_whitelist :82-86
// The crm.lead has_access checks stay in the caller as booleans.

import { CRM_LEAD_MODEL, CRM_MAIL_PLUGIN_MODULE } from './models';

/**
 * `_mail_models_access_whitelist` (:76-80): crm.lead is exposed for an access
 * right only when the user holds it; otherwise the parent list is unchanged.
 */
export function appendCrmLeadAccess(
  models: readonly string[],
  hasLeadAccess: boolean,
): readonly string[] {
  return hasLeadAccess ? [...models, CRM_LEAD_MODEL] : models;
}

/**
 * `_translation_modules_whitelist` (:82-86): the addon's translations are
 * served only when the user can create leads.
 */
export function appendCrmMailPluginTranslations(
  modules: readonly string[],
  canCreateLead: boolean,
): readonly string[] {
  return canCreateLead ? [...modules, CRM_MAIL_PLUGIN_MODULE] : modules;
}
