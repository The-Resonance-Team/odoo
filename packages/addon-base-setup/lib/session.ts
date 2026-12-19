// Pure port of base_setup's ir.http.session_info extension.
//
// Source: odoo-old/addons/base_setup/models/ir_http.py
// (Odoo 20 @ 67611077d3ee). The super() session payload, the user's group
// check and the sudo config lookup stay in the caller.

/**
 * The config parameter read at ir_http.py:12. data/base_setup_data.xml seeds
 * it to True at install; a missing parameter reads as False.
 */
export const SHOW_EFFECT_PARAMETER = 'base_setup.show_effect';

export interface ShowEffectSessionInfo {
  readonly show_effect: boolean;
}

/**
 * `session_info` (ir_http.py:9-14): only an internal user gets the
 * `show_effect` flag, with the config parameter's boolean value. A
 * non-internal user adds nothing, and the caller keeps the super() payload.
 */
export function showEffectSessionInfo(
  isInternalUser: boolean,
  showEffect: boolean,
): ShowEffectSessionInfo | null {
  return isInternalUser ? { show_effect: showEffect } : null;
}
