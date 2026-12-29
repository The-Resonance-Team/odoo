// Pure port of the portal_rating ir.http extension.
// Source: odoo-old/addons/portal_rating/models/ir_http.py (pinned 67611077d3ee)
//   IrHttp._get_translation_frontend_modules_name :9-15
// The HTTP request, the translation cache and the super chain stay in the
// caller.

/**
 * `_get_translation_frontend_modules_name` (ir_http.py:9-15): append
 * `'portal_rating'` to the frontend modules collected by the super chain, so
 * the portal_rating module's frontend translations are loaded. The source
 * concatenates without deduplicating (`mods + ['portal_rating']`): the module
 * is appended even when the chain already returned it, and the port preserves
 * that.
 */
export function computeFrontendTranslationModules(modules: readonly string[]): string[] {
  return [...modules, 'portal_rating'];
}
