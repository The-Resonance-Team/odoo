// Pure ports of the _process_leads notification and error decisions.
// Source: odoo-old/addons/crm_iap_enrich/models/crm_lead.py (pinned
// 67611077d3ee) :83-104, with send_notification from :106-108.
// The notification payload builders live in addon-iap-mail; this package
// only decides which one is sent and whether the error is re-raised.

/** service_name='reveal' (crm_lead.py:89). */
export const REVEAL_SERVICE_NAME = 'reveal';
/** The English title of the no-credit notification (crm_lead.py:90). */
export const NO_CREDIT_TITLE = 'Not enough credits for Lead Enrichment';
/** The English error notification message (crm_lead.py:95). */
export const ENRICH_ERROR_MESSAGE = 'An error occurred during lead enrichment';
/** The English success notification message (crm_lead.py:101). */
export const ENRICH_SUCCESS_MESSAGE = 'The leads/opportunities have successfully been enriched';

/** InsufficientCreditError vs any other exception (crm_lead.py:85, :92). */
export type EnrichFailureKind = 'insufficient-credit' | 'other';
export type EnrichNotification = 'success' | 'no-credit' | 'error';

export interface EnrichFailurePlan {
  /** Which notification to send, or null when notifications are off. */
  readonly notification: EnrichNotification | null;
  /** Insufficient credit is re-raised; other errors return an empty lead set. */
  readonly rethrow: boolean;
}

/** `send_notification = not from_cron` (crm_lead.py:107-108). */
export function shouldSendEnrichNotification(fromCron: boolean): boolean {
  return !fromCron;
}

/**
 * The except branches of `_process_leads` (crm_lead.py:85-97): insufficient
 * credit notifies with the reveal service and the no-credit title and is
 * re-raised; any other error notifies with the error message and is swallowed.
 * The caller classifies its own error as one of the two kinds.
 */
export function planEnrichFailure(
  kind: EnrichFailureKind,
  sendNotification: boolean,
): EnrichFailurePlan {
  if (kind === 'insufficient-credit') {
    return { notification: sendNotification ? 'no-credit' : null, rethrow: true };
  }
  return { notification: sendNotification ? 'error' : null, rethrow: false };
}

/** The else branch (crm_lead.py:98-102): the success notification, when enabled. */
export function planEnrichSuccess(sendNotification: boolean): EnrichNotification | null {
  return sendNotification ? 'success' : null;
}
