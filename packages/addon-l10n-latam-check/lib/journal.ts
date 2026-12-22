// Journal decisions of Odoo 20 `l10n_latam_check`.
// Source: odoo-old/addons/l10n_latam_check/models/account_journal.py.

import type { JournalType } from './types';

export interface JournalPaymentMethodLine {
  readonly id: bigint;
  readonly direction: 'inbound' | 'outbound';
  /** `payment_account_id`; null when unset. */
  readonly paymentAccountId: bigint | null;
}

export interface CompanyAccount {
  readonly companyId: bigint;
  readonly accountId: bigint;
}

export interface JournalOutstandingAccountInput {
  /** `journal.country_code`, the company's country code. */
  readonly countryCode: string | null;
  readonly journalType: JournalType | string;
  readonly companyId: bigint;
  /** Every payment method line of the journal, inbound and outbound. */
  readonly lines: readonly JournalPaymentMethodLine[];
  /**
   * `account.account` records with code 1.1.1.02.003 grouped by company
   * (`inbound_payment_accounts`), searched by the caller.
   */
  readonly inboundAccounts: readonly CompanyAccount[];
  /** The 1.1.1.02.004 accounts grouped by company (`outbound_payment_accounts`). */
  readonly outboundAccounts: readonly CompanyAccount[];
}

export interface JournalAccountAssignment {
  readonly lineId: bigint;
  /** The account to write; null is Odoo's empty recordset (a False write). */
  readonly accountId: bigint | null;
}

/**
 * `account.journal.create` (account_journal.py:24-50): after creating Argentine
 * bank or cash journals, every payment method line without a payment account
 * gets the company's outstanding receipt account (inbound) or outstanding
 * payment account (outbound). The journal and account searches stay with the
 * caller; this decides the writes.
 */
export function journalOutstandingAccountPlan(
  input: JournalOutstandingAccountInput,
): JournalAccountAssignment[] {
  if (
    input.countryCode !== 'AR' ||
    (input.journalType !== 'bank' && input.journalType !== 'cash')
  ) {
    return [];
  }
  const assignments: JournalAccountAssignment[] = [];
  // Odoo writes the inbound lines first, then the outbound ones (account_journal.py:40-48).
  for (const direction of ['inbound', 'outbound'] as const) {
    const accounts = direction === 'inbound' ? input.inboundAccounts : input.outboundAccounts;
    const account = accounts.find((candidate) => candidate.companyId === input.companyId);
    for (const line of input.lines) {
      if (line.direction !== direction || line.paymentAccountId != null) continue;
      assignments.push({ lineId: line.id, accountId: account?.accountId ?? null });
    }
  }
  return assignments;
}
