// Checks mass transfer wizard decisions of Odoo 20 `l10n_latam_check`.
// Source: odoo-old/addons/l10n_latam_check/wizard/l10n_latam_payment_mass_transfer.py.

import type { Domain } from './types';

/** A selected check as the transfer wizard validates it. */
export interface SourceCheck {
  readonly id: bigint;
  readonly paymentMethodLineCode: string | null;
  /** `check.payment_id.state`. */
  readonly paymentState: string | null;
  readonly currencyId: bigint | null;
  /** `check.current_journal_id`; null when not on hand. */
  readonly currentJournalId: bigint | null;
}

export type SourceJournalResult =
  | { readonly journalId: bigint; readonly error: null }
  | { readonly journalId: null; readonly error: string };

/**
 * `_get_source_journal` (l10n_latam_payment_mass_transfer.py:61-78): the
 * checks must be posted new third-party checks, in one currency, on hand on
 * one journal. Returns that journal or the first ValidationError message, in
 * Odoo's check order.
 */
export function sourceJournal(checks: readonly SourceCheck[]): SourceJournalResult {
  if (!checks.length) {
    return { journalId: null, error: 'Please select the checks to transfer.' };
  }
  if (checks.some((check) => check.paymentMethodLineCode !== 'new_third_party_checks')) {
    return {
      journalId: null,
      error:
        'You have selected records which are not third party checks. ' +
        'Please call this action from the Third Party Checks menu.',
    };
  }
  if (checks.some((check) => check.paymentState === 'draft' || check.paymentState === 'canceled')) {
    return {
      journalId: null,
      error: 'All the selected checks must be linked to posted payments.',
    };
  }
  const currencies = new Set(
    checks.map((check) => check.currencyId).filter((id): id is bigint => id !== null),
  );
  if (currencies.size > 1) {
    return {
      journalId: null,
      error: 'All the selected checks must use the same currency.',
    };
  }
  const journalIds = [
    ...new Set(
      checks
        .map((check) => check.currentJournalId)
        .filter((journalId): journalId is bigint => journalId !== null),
    ),
  ];
  if (journalIds.length !== 1) {
    return {
      journalId: null,
      error: 'All the selected checks must be on hand and on the same journal.',
    };
  }
  return { journalId: journalIds[0], error: null };
}

/** `default_get`'s active-model guard (l10n_latam_payment_mass_transfer.py:40-45). */
export function massTransferDefaultError(activeModel: string | null): string | null {
  if (activeModel && activeModel !== 'l10n_latam.check') {
    return (
      'This action can only be used on third party checks. ' +
      'Please call it from the Third Party Checks menu.'
    );
  }
  return null;
}

export interface MassTransferDefaultInput {
  readonly activeModel: string | null;
  /** `fields_list` of `default_get`. */
  readonly fields: readonly string[];
  /** `browse(active_ids).exists()`. */
  readonly checks: readonly SourceCheck[];
}

export interface MassTransferDefaultResult {
  readonly error: string | null;
  readonly values: {
    readonly fromJournalId?: bigint | null;
    readonly checkIds?: readonly bigint[];
  };
}

/**
 * `default_get` (l10n_latam_payment_mass_transfer.py:37-53): opened from the
 * check menu, it prefills the source journal and the selected checks when
 * asked for. The base defaults are the caller's.
 */
export function massTransferDefaultValues(
  input: MassTransferDefaultInput,
): MassTransferDefaultResult {
  const activeModelError = massTransferDefaultError(input.activeModel);
  if (activeModelError) return { error: activeModelError, values: {} };
  if (!input.activeModel) return { error: null, values: {} };
  const journal = sourceJournal(input.checks);
  if (journal.error !== null) return { error: journal.error, values: {} };
  return {
    error: null,
    values: {
      ...(input.fields.includes('from_journal_id') ? { fromJournalId: journal.journalId } : {}),
      ...(input.fields.includes('check_ids')
        ? { checkIds: input.checks.map((check) => check.id) }
        : {}),
    },
  };
}

/**
 * `_check_source_journal` (l10n_latam_payment_mass_transfer.py:55-59): the
 * wizard's source journal must be the one the checks are on. The checks'
 * validation runs first and its message wins.
 */
export function checkSourceJournal(
  fromJournalId: bigint | null,
  checks: readonly SourceCheck[],
): string | null {
  const journal = sourceJournal(checks);
  if (journal.error !== null) return journal.error;
  if (fromJournalId !== journal.journalId) {
    return 'The checks must be transferred from the journal they are currently on.';
  }
  return null;
}

export interface TransferCompany {
  readonly transferAccountId: bigint | null;
  readonly displayName: string;
}

/**
 * `_create_payments` transfer-account guard (l10n_latam_payment_mass_transfer.py:84-92):
 * both companies must share their inter-bank transfer account.
 */
export function checkTransferAccounts(
  fromCompany: TransferCompany,
  toCompany: TransferCompany,
): string | null {
  if (fromCompany.transferAccountId === toCompany.transferAccountId) return null;
  return `The Inter-Banks Transfer Account of "${fromCompany.displayName}" and "${toCompany.displayName}" must be the same to transfer checks between them.`;
}

export interface MethodLineRef {
  readonly id: bigint;
  readonly code: string | null;
}

/**
 * `_create_payments` method selection (l10n_latam_payment_mass_transfer.py:96-98):
 * the first outbound line of the source journal that can move a check.
 */
export function selectOutboundTransferMethodLine(
  lines: readonly MethodLineRef[],
): MethodLineRef | null {
  return (
    lines.find(
      (line) => line.code === 'out_third_party_checks' || line.code === 'return_third_party_checks',
    ) ?? null
  );
}

/**
 * `_create_payments` destination selection
 * (l10n_latam_payment_mass_transfer.py:124-126): the first inbound existing
 * third-party check line, if any.
 */
export function selectInboundTransferMethodLine(
  lines: readonly MethodLineRef[],
): MethodLineRef | null {
  return lines.find((line) => line.code === 'in_third_party_checks') ?? null;
}

export interface TransferPaymentInput {
  readonly paymentDate: string | null;
  readonly communication: string | null;
  readonly currencyId: bigint | null;
  readonly checkAmounts: readonly number[];
  readonly checkIds: readonly bigint[];
  readonly fromJournalId: bigint | null;
  readonly toJournalId: bigint | null;
  readonly fromCompanyPartnerId: bigint | null;
  readonly toCompanyPartnerId: bigint | null;
  readonly outboundMethodLineId: bigint | null;
  readonly inboundMethodLineId: bigint | null;
}

export interface TransferPaymentValues {
  readonly date: string | null;
  readonly amount: number;
  readonly partnerId: bigint | null;
  readonly paymentType: 'inbound' | 'outbound';
  readonly memo: string | null;
  readonly journalId: bigint | null;
  readonly currencyId: bigint | null;
  readonly paymentMethodLineId: bigint | null;
  readonly moveCheckIds: readonly bigint[];
}

export interface TransferPaymentPlan {
  readonly outbound: TransferPaymentValues;
  readonly inbound: TransferPaymentValues;
  /** Set on the inbound payment when the destination journal can receive the checks. */
  readonly inboundMethodLineId: bigint | null;
  /** The inbound post uses `l10n_ar_skip_remove_check` when it cannot. */
  readonly inboundSkipsCheckRemoval: boolean;
}

/**
 * `_create_payments` payment values (l10n_latam_payment_mass_transfer.py:93-134):
 * the outbound payment that takes the checks out of the source journal and
 * the inbound one that receives them in the destination journal. Posting,
 * messages and reconciliation are the caller's.
 */
export function transferPaymentPlan(input: TransferPaymentInput): TransferPaymentPlan {
  const amount = input.checkAmounts.reduce((total, value) => total + value, 0);
  const common = {
    date: input.paymentDate,
    amount,
    memo: input.communication,
    currencyId: input.currencyId,
    moveCheckIds: input.checkIds,
  };
  return {
    outbound: {
      ...common,
      partnerId: input.fromCompanyPartnerId,
      paymentType: 'outbound',
      journalId: input.fromJournalId,
      paymentMethodLineId: input.outboundMethodLineId,
    },
    inbound: {
      ...common,
      partnerId: input.toCompanyPartnerId,
      paymentType: 'inbound',
      journalId: input.toJournalId,
      paymentMethodLineId: null,
    },
    inboundMethodLineId: input.inboundMethodLineId,
    inboundSkipsCheckRemoval: input.inboundMethodLineId === null,
  };
}

/**
 * The two messages posted after a transfer
 * (l10n_latam_payment_mass_transfer.py:136-139). The HTML links are the
 * caller's `_get_html_link` output.
 */
export function transferMessageBodies(
  outboundLink: string,
  inboundLink: string,
): { readonly inboundBody: string; readonly outboundBody: string } {
  return {
    inboundBody: `This payment has been created from: ${outboundLink}`,
    outboundBody: `A second payment has been created: ${inboundLink}`,
  };
}

/**
 * `_create_payments` reconciliation filter
 * (l10n_latam_payment_mass_transfer.py:141-144): lines on the outbound
 * destination account that are not reconciled yet.
 */
export function shouldReconcileTransferLine(input: {
  readonly accountId: bigint | null;
  readonly reconciled: boolean;
  readonly destinationAccountId: bigint | null;
}): boolean {
  return input.accountId === input.destinationAccountId && !input.reconciled;
}

/**
 * The `to_journal_id` domain of the wizard (l10n_latam_payment_mass_transfer.py:19-25):
 * bank or cash journals other than the source, in the source journal's currency.
 */
export function massTransferDestinationDomain(
  fromJournalId: bigint | null,
  fromJournalCurrencyId: bigint | null,
): Domain {
  return [
    ['type', 'in', ['bank', 'cash']],
    ['id', '!=', fromJournalId],
    ['currency_id', '=', fromJournalCurrencyId],
  ];
}
