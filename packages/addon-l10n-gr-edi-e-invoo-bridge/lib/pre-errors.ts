/**
 * Pre-send validation of the e-invoo direct bridge.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo_bridge/models/account_move.py:15,21-35`.
 */
import { E_INVOO_TOKEN_NOT_SET } from './errors';

/** Action attached to the missing-token error (account_move.py:28-33). */
export interface MethodoosTokenAction {
  name: string;
  type: 'ir.actions.act_url';
  target: 'self';
  url: string;
}

/** One actionable pre-error entry (account_move.py:25-34). */
export interface MethodoosTokenEntry {
  message: string;
  action_text: string;
  action: MethodoosTokenAction;
}

/** The missing-token entry and the dictionary key it is stored under. */
export interface MethodoosTokenPreError {
  key: 'l10n_gr_edi_missing_methodoos_token';
  entry: MethodoosTokenEntry;
}

/**
 * Missing Methodoos API token pre-error.
 *
 * Odoo 20 `account_move.py:21-35` (`_l10n_gr_edi_get_pre_error_dict`
 * extension): a sale document (receipts included) whose company has no API
 * token adds `l10n_gr_edi_missing_methodoos_token` with a Settings action;
 * otherwise the inherited dictionary is unchanged. `isSaleDocument` is
 * `is_sale_document(include_receipts=True)`.
 */
export function methodoosTokenPreError(input: {
  isSaleDocument: boolean;
  hasApiToken: boolean;
}): MethodoosTokenPreError | null {
  if (!input.isSaleDocument || input.hasApiToken) {
    return null;
  }
  return {
    key: 'l10n_gr_edi_missing_methodoos_token',
    entry: {
      message: E_INVOO_TOKEN_NOT_SET,
      action_text: 'View Settings',
      action: {
        name: 'Settings',
        type: 'ir.actions.act_url',
        target: 'self',
        url: '/odoo/settings#l10n_gr_edi_aade_settings',
      },
    },
  };
}

/**
 * Error-document payload when the company has no API token.
 *
 * Odoo 20 `account_move.py:108-112`: every invoice of the company gets
 * `_l10n_gr_edi_create_error_document(invoice, {'error': error_message})`.
 */
export function missingTokenErrorDocument(): { error: string } {
  return { error: E_INVOO_TOKEN_NOT_SET };
}
