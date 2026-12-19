// Pure ports of the Odoo 20 account_peppol account.journal behavior.
// Source: odoo-old/addons/account_peppol/models/account_journal.py
//   _check_type_for_peppol_journal                    :13-19
//   _compute_show_refresh_out_einvoices_status_button :21-36
//   _compute_show_fetch_in_einvoices_button           :38-47
//   _get_onboarding_action_data                      :70-84
// The records and the action records are the caller's.

/** The constraint message (account_journal.py:16-19). */
export const PEPPOL_JOURNAL_TYPE_ERROR =
  "You can't change the type of a journal used for Peppol invoice reception to" +
  "a type different than 'Purchase'.\nPlease change the journal used for Peppol" +
  ' reception before changing the type of this journal.';

/** _check_type_for_peppol_journal (account_journal.py:13-19): a Peppol journal stays purchase. */
export function checkPeppolJournalTypeChange(
  isPeppolJournal: boolean,
  journalType: string,
): string | null {
  return isPeppolJournal && journalType !== 'purchase' ? PEPPOL_JOURNAL_TYPE_ERROR : null;
}

export interface PeppolJournalRef {
  readonly type: string;
  readonly isSelfBilling?: boolean;
  readonly isPeppolJournal?: boolean;
  readonly proxyState?: string | null;
}

/**
 * _compute_show_refresh_out_einvoices_status_button (account_journal.py:21-36):
 * a sender-state company shows the button on sale journals, or on purchase
 * journals that are self-billing.
 */
export function computeShowRefreshOutEInvoicesStatusButton(
  journal: PeppolJournalRef,
  senderStates: readonly string[],
): boolean {
  return Boolean(
    journal.proxyState &&
    senderStates.includes(journal.proxyState) &&
    (journal.type === 'sale' || (journal.type === 'purchase' && journal.isSelfBilling)),
  );
}

/**
 * _compute_show_fetch_in_einvoices_button (account_journal.py:38-47): the
 * Peppol purchase journal of a receiver company, unless self-billing.
 */
export function computeShowFetchInEInvoicesButton(journal: PeppolJournalRef): boolean {
  return Boolean(
    journal.isPeppolJournal &&
    journal.proxyState === 'receiver' &&
    journal.type === 'purchase' &&
    !journal.isSelfBilling,
  );
}

export type OnboardingAction =
  | { readonly title: string; readonly action: 'peppol-form' }
  | { readonly title: string; readonly action: 'account-config' }
  | null;

/**
 * _get_onboarding_action_data (account_journal.py:70-84): outside the default
 * Peppol countries the base behavior is kept (null); an unregistered company
 * is invited to activate Peppol, otherwise the settings are opened.
 */
export function getOnboardingActionData(input: {
  readonly countryCode?: string | null;
  readonly proxyState?: string | null;
  readonly peppolDefaultCountries: readonly string[];
}): OnboardingAction {
  if (!input.countryCode || !input.peppolDefaultCountries.includes(input.countryCode)) {
    return null;
  }
  if (input.proxyState === 'not_registered') {
    return { title: 'Activate Peppol', action: 'peppol-form' };
  }
  return { title: 'Peppol Settings', action: 'account-config' };
}
