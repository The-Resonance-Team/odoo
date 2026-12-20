/**
 * German report rendering context.
 *
 * Ported from addons/l10n_de/models/ir_actions_report.py (Odoo 20):
 * `_get_rendering_context` adds the paperformat header spacing under
 * `din_header_spacing` for the DIN 5008 layout.
 */

/**
 * ir_actions_report.py:7-11 `_get_rendering_context`: returns the given
 * context with `din_header_spacing` set from
 * `report.get_paperformat().header_spacing`. The caller supplies the context
 * the base implementation produced.
 */
export function withDinHeaderSpacing<T extends Record<string, unknown>>(
  data: T,
  headerSpacing: number,
): T & { din_header_spacing: number } {
  return { ...data, din_header_spacing: headerSpacing };
}
