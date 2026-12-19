// `ir.http` payment behavior.
// Source: Odoo 20 addons/payment/models/ir_http.py.

/**
 * `_get_translation_frontend_modules_name` (ir_http.py:10-13): the payment
 * module is added to the frontend translation modules.
 */
export function getTranslationFrontendModulesName(modules: readonly string[]): string[] {
  return [...modules, 'payment'];
}
