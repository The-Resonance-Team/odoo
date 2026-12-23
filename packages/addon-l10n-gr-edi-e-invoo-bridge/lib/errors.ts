/**
 * Errors and source messages of the e-invoo direct bridge.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo_bridge/exceptions.py:1-13` and
 * `models/account_move.py:15`.
 */

/** `E_INVOO_TOKEN_NOT_SET` (account_move.py:15), as the English source string. */
export const E_INVOO_TOKEN_NOT_SET = 'The Methodoos API token is not configured.';

/** Default `EInvooRequestError` message (exceptions.py:6-8). */
export const E_INVOO_REQUEST_ERROR_MESSAGE =
  'The electronic invoicing process could not be completed. Please retry later.';

/** `EInvooAuthenticationError` message (exceptions.py:11-13). */
export const E_INVOO_AUTHENTICATION_ERROR_MESSAGE = 'The Methodoos API token is invalid.';

/**
 * A failed e-invoo request.
 *
 * Odoo 20 `exceptions.py:6-8` (`EInvooRequestError`): the given message, or
 * the default one when it is empty.
 */
export class EInvooRequestError extends Error {
  /** Which branch a caller that catches the parent error takes. */
  readonly kind: 'request' | 'authentication' = 'request';

  constructor(message?: string | null) {
    super(message || E_INVOO_REQUEST_ERROR_MESSAGE);
    this.name = 'EInvooRequestError';
  }
}

/**
 * The provider rejected the API token.
 *
 * Odoo 20 `exceptions.py:11-13` (`EInvooAuthenticationError`): a subclass of
 * `EInvooRequestError` with the fixed invalid-token message, so a caller that
 * only catches the parent still handles it.
 */
export class EInvooAuthenticationError extends EInvooRequestError {
  override readonly kind = 'authentication' as const;

  constructor() {
    super(E_INVOO_AUTHENTICATION_ERROR_MESSAGE);
    this.name = 'EInvooAuthenticationError';
  }
}
