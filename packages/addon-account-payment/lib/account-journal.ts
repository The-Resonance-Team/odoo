// Pure port of the account_payment journal guard of Odoo 20.
// Source: odoo-old/addons/account_payment/models/account_journal.py
//   _unlink_except_linked_to_payment_provider :10-21
//
// The decision is returned; the caller performs the unlink or raises.

export interface LinkedPaymentProvider {
  readonly displayName: string;
}

export interface JournalUnlinkCheck {
  readonly blocked: boolean;
  /**
   * The linked providers, to be joined with ', ' in the Odoo message "You must
   * first uninstall a payment provider before deleting its journal.\nLinked
   * providers: %s".
   */
  readonly linkedProviderNames: readonly string[];
}

/**
 * _unlink_except_linked_to_payment_provider (account_journal.py:10-21): a
 * journal linked to a payment provider cannot be deleted, unless the context
 * forces the delete.
 */
export function checkJournalUnlink(
  forceDelete: boolean,
  linkedProviders: readonly LinkedPaymentProvider[],
): JournalUnlinkCheck {
  if (forceDelete) {
    return { blocked: false, linkedProviderNames: [] };
  }
  return {
    blocked: linkedProviders.length > 0,
    linkedProviderNames: linkedProviders.map((provider) => provider.displayName),
  };
}
