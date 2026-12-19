/**
 * Port of the per-record decision of `_is_studio_custom`
 * (addons/base_import_module/models/ir_module.py:727-755).
 *
 * Odoo parses each XML file with lxml and each record's `context` attribute
 * with `ast.literal_eval`. That I/O and parsing are caller-supplied; this
 * port receives the evaluated contexts. A truthy context with a truthy
 * `studio` key means the module was made with Studio. Values that are not
 * mapping-like behave like Odoo's caught AttributeError: false.
 */
export function isStudioContext(context: unknown): boolean {
  if (context === null || typeof context !== 'object' || Array.isArray(context)) {
    return false;
  }
  return Boolean((context as Record<string, unknown>).studio);
}

/** Any record context marks the module as a Studio customization (ir_module.py:741-754). */
export function isStudioCustom(recordContexts: Iterable<unknown>): boolean {
  for (const context of recordContexts) {
    if (isStudioContext(context)) {
      return true;
    }
  }
  return false;
}
