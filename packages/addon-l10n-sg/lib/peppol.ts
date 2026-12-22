/**
 * Peppol participant-status plan of l10n_sg/models/account_edi_proxy_user.py:7-21.
 *
 * The override snapshots the SG receivers (proxy state 'receiver' and routing
 * scheme 0195), lets super() refresh the participant status, and triggers the
 * auto-register cron when new SG receivers appeared. The cron itself and the
 * register/deregister hooks (__init__.py:8-16) are side effects and out of
 * scope; this module decides the domain and whether the trigger is needed.
 */

export const SG_PEPPOL_ROUTING_SCHEME = '0195';

/** The SG receiver domain (account_edi_proxy_user.py:8-11) as [field, operator, value]. */
export const SG_PEPPOL_RECEIVER_DOMAIN = [
  ['company_id.account_peppol_proxy_state', '=', 'receiver'],
  ['company_id.routing_scheme', '=', '0195'],
] as const;

export interface SgPeppolCompanyState {
  /** Identity used to diff the before/after snapshots (a user or company id). */
  readonly id: string;
  readonly accountPeppolProxyState: string | null;
  readonly routingScheme: string | null;
}

/** filtered_domain(SG_PEPPOL_RECEIVER_DOMAIN) for one record. */
export function isSgPeppolReceiver(state: SgPeppolCompanyState): boolean {
  return state.accountPeppolProxyState === 'receiver' && state.routingScheme === '0195';
}

export interface SgParticipantStatusPlan {
  /** The ids of the receivers that appeared during super(). */
  readonly newReceiverIds: readonly string[];
  /** True when the cron exists and at least one receiver appeared. */
  readonly triggerCron: boolean;
}

/**
 * The decision of account_edi_proxy_user.py:12-21: prev = before filtered,
 * new = (after filtered) - prev, trigger when new is non-empty and the cron
 * ref resolves.
 */
export function sgParticipantStatusPlan(input: {
  readonly before: readonly SgPeppolCompanyState[];
  readonly after: readonly SgPeppolCompanyState[];
  readonly cronAvailable: boolean;
}): SgParticipantStatusPlan {
  const previous = new Set(input.before.filter(isSgPeppolReceiver).map((state) => state.id));
  const newReceiverIds = input.after
    .filter(isSgPeppolReceiver)
    .map((state) => state.id)
    .filter((id) => !previous.has(id));
  return {
    newReceiverIds,
    triggerCron: input.cronAvailable && newReceiverIds.length > 0,
  };
}
