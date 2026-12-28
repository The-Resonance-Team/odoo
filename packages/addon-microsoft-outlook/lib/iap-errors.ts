// IAP error messages used by Odoo 20 microsoft_outlook.
// Source: odoo-old/addons/google_gmail/tools.py:1-6 (imported by microsoft_outlook_mixin.py:19).

/** The translated messages Odoo returns for known IAP errors. */
export const IAP_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  not_configured: 'Something went wrong. Try again later',
  no_subscription: "You don't have an active subscription",
};

/**
 * get_iap_error_message (google_gmail/tools.py:1-6): a known error gets its
 * message, an unknown one is returned unchanged. Odoo wraps both in `env._`;
 * translating is the caller's.
 */
export function getIapErrorMessage(error: string): string {
  return IAP_ERROR_MESSAGES[error] ?? error;
}
