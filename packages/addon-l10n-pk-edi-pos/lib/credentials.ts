// FBR shop credentials of a POS configuration.
// Source: odoo-old/addons/l10n_pk_edi_pos/models/pos_config.py:40-46.

import type { PkPosConfig } from './types';

/** `ir.config_parameter` key of the sandbox token (data/l10n_pk_edi_pos_data.xml:3-5). */
export const SANDBOX_TOKEN_PARAM = 'l10n_pk_edi_pos.sandbox_token';

export interface PkCredentials {
  /** `POSID` of the payload; null is Odoo's False. */
  readonly posid: number | null;
  readonly token: string | null;
}

/**
 * `_l10n_pk_edi_pos_credentials` (models/pos_config.py:40-46): production uses
 * the shop id and shop token, the sandbox the test shop id and the sandbox
 * token read from `ir.config_parameter`.
 */
export function pkPosCredentials(
  config: Pick<PkPosConfig, 'sandbox' | 'identifier' | 'testIdentifier' | 'token'>,
  sandboxToken: string | null = null,
): PkCredentials {
  if (!config.sandbox) {
    return { posid: config.identifier ?? null, token: config.token ?? null };
  }
  return { posid: config.testIdentifier ?? null, token: sandboxToken };
}
