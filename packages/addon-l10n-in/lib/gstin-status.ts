// GSTIN status response mapping of Odoo 20's l10n_in
// (l10n_in/models/res_partner.py:136-224). The IAP call, the bus notification
// and the ORM writes are not ported; the response becomes an outcome value.

/** The subset of the IAP response the status check reads. */
export interface GstinStatusResponse {
  readonly data?: {
    readonly sts?: string;
    readonly cxdt?: string;
  };
  readonly error?: readonly {
    readonly code?: string;
    readonly message?: string;
  }[];
}

export type GstinStatusOutcome =
  | { readonly kind: 'no-credit' }
  | { readonly kind: 'verified'; readonly status: boolean; readonly message: string | null }
  | { readonly kind: 'invalid-gstin' }
  | { readonly kind: 'error'; readonly messages: readonly string[] };

/**
 * Odoo's default error message (res_partner.py:194-200) without the trailing
 * `withResponse: %(response)s`, which renders a Python dict repr that is not
 * ported.
 */
export const GSTIN_STATUS_ERROR =
  'Something went wrong while fetching the GST status.Please Contact Support if the error persists';

/**
 * The decision tree of `action_l10n_in_verify_gstin_status`
 * (res_partner.py:136-224) after the IAP response: no-credit leaves the status
 * untouched, 'Active' (case-insensitive) verifies the GSTIN, any other status
 * unverifies it with a message, and errors either raise the invalid-GSTIN
 * error or a list of [code] message strings. Python casefold is approximated by
 * toLowerCase (ASCII statuses only). The verified date Odoo writes is
 * fields.Date.context_today, supplied by the caller.
 */
export function gstinStatusOutcome(input: {
  readonly response: GstinStatusResponse;
  readonly vat: string;
  readonly isProduction: boolean;
}): GstinStatusOutcome {
  const errors = input.response.error ?? [];
  if (errors.some((error) => error.code === 'no-credit')) return { kind: 'no-credit' };

  const gstStatus = input.response.data?.sts ?? '';
  if (gstStatus.toLowerCase() === 'active') {
    return { kind: 'verified', status: true, message: null };
  }
  if (gstStatus) {
    const dateFrom = input.response.data?.cxdt ?? '';
    let message = /\d/.test(dateFrom)
      ? `GSTIN ${input.vat} is ${gstStatus} and Effective from ${dateFrom}.`
      : `GSTIN ${input.vat} is ${gstStatus}, effective date is not available.`;
    if (!input.isProduction) {
      message += ' Warning: You are currently in a test environment. The result is a dummy.';
    }
    return { kind: 'verified', status: false, message };
  }
  if (errors.some((error) => error.code === 'SWEB_9035')) return { kind: 'invalid-gstin' };
  const messages = errors.map(
    (error) => `[${error.code || 'Unknown'}] ${error.message || GSTIN_STATUS_ERROR}`,
  );
  return { kind: 'error', messages: messages.length > 0 ? messages : [GSTIN_STATUS_ERROR] };
}
