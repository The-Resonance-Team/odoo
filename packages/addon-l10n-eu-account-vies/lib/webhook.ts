// The pure part of the IAP VIES webhook controller.
//
// Source: odoo-old/addons/l10n_eu_account_vies/controllers/webhook.py
// (Odoo 20 @ 67611077d3ee).

import type { ViesStatus } from './status';

/** Warning logged when the token does not verify (webhook.py:19). */
export const VIES_WEBHOOK_TOKEN_MISMATCH = 'VIES update failed: webhook_token does not match.';

export interface ViesWebhookPlan {
  /** The VAT recovered from the verified token. */
  vat: string;
  /** The status IAP sent with the callback. */
  status: ViesStatus;
  /** `res.partner.search` domain, run as superuser (webhook.py:22). */
  partnerDomain: readonly [readonly ['vat', '=', string]];
}

/**
 * `webhook_update_vies` (webhook.py:12-23): a token that verifies to a VAT
 * selects every partner with that exact VAT and applies the status; a token
 * that verifies to nothing only logs the warning. The HMAC token format and
 * verification are `odoo.tools.hash_sign`/`verify_hash_signed` framework
 * crypto, out of scope here: this plan starts from the verified VAT.
 */
export function planViesWebhookUpdate(input: {
  verifiedVat: string | null;
  status: ViesStatus;
}): ViesWebhookPlan | null {
  if (!input.verifiedVat) {
    return null;
  }
  return {
    vat: input.verifiedVat,
    status: input.status,
    partnerDomain: [['vat', '=', input.verifiedVat]],
  };
}
