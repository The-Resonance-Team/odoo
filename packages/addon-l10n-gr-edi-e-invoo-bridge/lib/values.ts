/**
 * Python value checks shared by the bridge decisions.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo_bridge/models/account_move.py:72-76` and
 * `models/account_move_send.py:55-56`.
 */

/** `isinstance(value, dict)` for a JSON-like value. */
export function isDict(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
