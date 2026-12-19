// Pure ports of the Odoo 20 account_peppol res.config.settings decisions.
// Source: odoo-old/addons/account_peppol/models/res_config_settings.py
//   _compute_peppol_use_parent_company   :44-55 (see company.ts)
//   _compute_peppol_participation_role   :57-65 (see company.ts)
//   _inverse_peppol_participation_role   :67-77
// The ORM writes and the Peppol proxy calls are the caller's.

export type ParticipationRolePlan = 'deregister_to_sender' | 'register_as_receiver' | null;

/**
 * _inverse_peppol_participation_role (res_config_settings.py:67-77): with an EDI
 * user, choosing sending only while not a sender deregisters the participant
 * from the SMP; choosing sending and receiving while not already registered
 * registers it and refreshes its status. The two network calls are the
 * caller's.
 */
export function getParticipationRolePlan(input: {
  readonly role: string | false | null | undefined;
  readonly proxyState?: string | null;
  readonly hasEdiUser: boolean;
}): ParticipationRolePlan {
  if (!input.hasEdiUser) {
    return null;
  }
  if (input.role === 'sending_only' && input.proxyState !== 'sender') {
    return 'deregister_to_sender';
  }
  if (
    input.role === 'sending_and_receiving' &&
    input.proxyState !== 'smp_registration' &&
    input.proxyState !== 'receiver'
  ) {
    return 'register_as_receiver';
  }
  return null;
}
