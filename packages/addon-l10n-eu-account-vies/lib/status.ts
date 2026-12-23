// VIES status handling shared by the validity compute, the IAP calls and the
// webhook.
//
// Source: odoo-old/addons/l10n_eu_account_vies/models/res_partner.py
// (Odoo 20 @ 67611077d3ee).

/** A status returned by the VIES IAP service. Odoo compares it as a string. */
export type ViesStatus = 'valid' | 'unassigned' | 'pending' | 'fault' | (string & {});

/** The effect of one VIES status on a partner. */
export interface ViesStatusUpdate {
  /** `self.vies_valid = status == 'valid'` (res_partner.py:170). */
  viesValid: boolean;
  /** Chatter message from `_update_vies_status`, or null when the status has none. */
  message: string | null;
}

/**
 * `_update_vies_status` (res_partner.py:169-180): only `valid` marks the VAT
 * valid; `pending`, `fault`, `valid` and `unassigned` log a message. The
 * English source of the translated `env._` text is returned verbatim.
 */
export function viesStatusUpdate(status: ViesStatus): ViesStatusUpdate {
  let message: string | null = null;
  if (status === 'pending') {
    message = 'The VIES check is pending. The status will be updated soon.';
  } else if (status === 'fault') {
    message = 'The VIES check failed. Please check the Tax ID manually.';
  } else if (status === 'valid' || status === 'unassigned') {
    message = `The Intra-Community validity has been updated to: ${status}.`;
  }
  return { viesValid: status === 'valid', message };
}
