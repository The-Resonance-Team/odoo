// Pure ports of snailmail's error helpers.
// Source: odoo-old/addons/snailmail/models/snailmail_letter.py (pinned
// 67611077d3ee):
// - _get_error_message :340-357
// - _get_failure_type  :359-371
// Translation and the iap.account credit link stay with the caller.

export type SnailmailFailureType =
  | 'sn_credit'
  | 'sn_trial'
  | 'sn_price'
  | 'sn_fields'
  | 'sn_format'
  | 'sn_error';

/**
 * _get_error_message (snailmail_letter.py:340-357). The credit link is an
 * iap.account get_credits_url lookup, so the caller passes it. Codes the
 * source does not handle (ATTACHMENT_ERROR, LETTER_UNDELIVERABLE) fall through
 * to the unknown error message, exactly as in the source.
 */
export function getSnailmailErrorMessage(error: string, creditsUrl: string): string {
  switch (error) {
    case 'CREDIT_ERROR':
      return `You don't have enough credits to perform this operation.<br>Please go to your <a href=${creditsUrl} target="new">iap account</a>.`;
    case 'TRIAL_ERROR':
      return `You don't have an IAP account registered for this service.<br>Please go to <a href=${creditsUrl} target="new">iap.odoo.com</a> to claim your free credits.`;
    case 'NO_PRICE_AVAILABLE':
      return 'The country of the partner is not covered by Snailmail.';
    case 'MISSING_REQUIRED_FIELDS':
      return 'One or more required fields are empty.';
    case 'FORMAT_ERROR':
      return 'The attachment of the letter could not be sent. Please check its content and contact the support if the problem persists.';
    case 'TOO_MANY_PAGES':
      return 'The document to be sent exceeds the maximum allowed limit of 8 pages.';
    default:
      return 'An unknown error happened. Please contact the support.';
  }
}

const FAILURE_TYPE_BY_ERROR: Readonly<Record<string, SnailmailFailureType>> = {
  CREDIT_ERROR: 'sn_credit',
  TRIAL_ERROR: 'sn_trial',
  NO_PRICE_AVAILABLE: 'sn_price',
  MISSING_REQUIRED_FIELDS: 'sn_fields',
  FORMAT_ERROR: 'sn_format',
};

/** _get_failure_type (snailmail_letter.py:359-371): sn_error for the default. */
export function getSnailmailFailureType(error?: string | null): SnailmailFailureType {
  return (error && FAILURE_TYPE_BY_ERROR[error]) || 'sn_error';
}
