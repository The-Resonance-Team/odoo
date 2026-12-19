// Pure port of the website_mail ir.http extension.
// Source: odoo-old/addons/website_mail/models/ir_http.py (pinned 67611077d3ee)
//   IrHttp._get_translation_frontend_modules_name :9-12
// The HTTP request, the translation cache and the super chain stay in the
// caller.

/**
 * `_get_translation_frontend_modules_name` (ir_http.py:9-12): append
 * `'mail'` to the frontend modules collected by the super chain, so the mail
 * module's frontend translations are loaded together with the website's. The
 * source concatenates without deduplicating (`mods + ['mail']`): `'mail'`
 * is appended even when the chain already returned it, and the port preserves
 * that.
 */
export function computeFrontendTranslationModules(modules: readonly string[]): string[] {
  return [...modules, 'mail'];
}
