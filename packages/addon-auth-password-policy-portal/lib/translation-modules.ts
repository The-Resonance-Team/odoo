// Implementation (private): only index.ts is public (packages/README.md).
//
// Odoo 20 source: odoo-old/addons/auth_password_policy_portal/models/ir_http.py
//   IrHttp._get_translation_frontend_modules_name :8-11
// The inherited base list (http_routing's ['web'] plus other addons) is the
// caller's.

/** Module whose frontend translations the portal password field needs. */
export const PASSWORD_POLICY_FRONTEND_MODULE = 'auth_password_policy';

/**
 * The override's decision: append `auth_password_policy` to the inherited
 * frontend translation modules. Concatenation keeps order and duplicates, as
 * Odoo's `mods + ['auth_password_policy']` does.
 */
export function getFrontendTranslationModules(modules: readonly string[]): string[] {
  return [...modules, PASSWORD_POLICY_FRONTEND_MODULE];
}
