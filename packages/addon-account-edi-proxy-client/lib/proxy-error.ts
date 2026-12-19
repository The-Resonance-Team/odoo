// The EDI proxy error type and its English messages.
// Source: odoo-old/addons/account_edi_proxy_client/models/account_edi_proxy_user.py
// (pinned 67611077d3ee)
//   AccountEdiProxyError :18-23
//   demo guard           :107-109
//   connection errors    :120-135
//   invalid signature    :147-154

/**
 * AccountEdiProxyError (account_edi_proxy_user.py:18-23): a code plus an
 * optional server message; the exception text is the message or the code.
 * Odoo wraps the message with `_` at the raise site; the caller translates.
 */
export class AccountEdiProxyError extends Error {
  readonly code: string;
  /** Odoo's `message` attribute, False when no message was given. */
  readonly serverMessage: string | false;

  constructor(code: string, message: string | false = false) {
    super(message || code);
    this.name = 'AccountEdiProxyError';
    this.code = code;
    this.serverMessage = message;
  }
}

/** The demo-mode guard text (account_edi_proxy_user.py:109), untranslated. */
export const BLOCK_DEMO_MODE_MESSAGE = "Can't access the proxy in demo mode";

/** The invalid-signature text (account_edi_proxy_user.py:150-152). */
export const INVALID_SIGNATURE_MESSAGE =
  'Failed to connect to Odoo Access Point server. This might be due to another connection to Odoo Access Point server. It can occur if you have duplicated your database. \n\nIf you are not sure how to fix this, please contact our support.';

/** The transport-failure text (account_edi_proxy_user.py:123). */
export function connectionErrorMessage(url: string): string {
  return (
    'The url that this service requested returned an error. The url it tried to contact was ' + url
  );
}

/** The HTTP 404 text (account_edi_proxy_user.py:127). */
export function urlNotFoundMessage(url: string): string {
  return 'The url that this service tried to contact does not exist. The url was “' + url + '”';
}

/** The other HTTP error text (account_edi_proxy_user.py:130-134). */
export function urlErrorMessage(url: string, errorMessage: string): string {
  return (
    'The url that this service requested returned an error. The url it tried to contact was ' +
    url +
    '. ' +
    errorMessage
  );
}
