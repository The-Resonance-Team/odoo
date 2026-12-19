// Model and translation whitelists of the mail plugin controller.
// Source: odoo-old/addons/mail_plugin/controllers/mail_plugin.py (pinned
// 67611077d3ee): _mail_models_access_whitelist :225-227 and
// _translation_modules_whitelist :229-234.

/** The models the base mail plugin lets a user reach, whatever the access. */
export const MAIL_PLUGIN_ALLOWED_MODELS = ['res.partner'] as const;

/** The addons whose translations the base mail plugin returns. */
export const MAIL_PLUGIN_TRANSLATION_MODULES = ['mail_plugin'] as const;

/**
 * `_mail_models_access_whitelist(access)` (:225-227): the base controller
 * returns res.partner for read and write alike; `access` is unused.
 */
export function mailModelsAccessWhitelist(_access: string): readonly string[] {
  return MAIL_PLUGIN_ALLOWED_MODELS;
}

/** `_translation_modules_whitelist()` (:229-234). */
export function translationModulesWhitelist(): readonly string[] {
  return MAIL_PLUGIN_TRANSLATION_MODULES;
}

/** The `model in self._mail_models_access_whitelist(access)` checks. */
export function isMailPluginModelAllowed(model: string, access: string): boolean {
  return mailModelsAccessWhitelist(access).includes(model);
}
