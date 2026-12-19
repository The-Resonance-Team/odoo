// Pure ports of the Odoo 20 payment-register defaults and difference
// decisions. Source: odoo-old/addons/account/wizard/account_payment_register.py
//   _get_batch_journal                        :220-260
//   _get_wizard_values_from_batch             :294-319
//   _from_sibling_companies                  :321-327
//   _compute_show_payment_difference         :330-339
//   _compute_communication                  :493-503
//   _compute_group_payment                  :505-512
//   _compute_currency_id                    :514-519
//   _compute_journal_id                     :529-545
//   _compute_payment_method_line_id         :583-602
//   _compute_payment_difference             :870-882
//   _compute_writeoff_is_exchange_account   :884-896
//   _compute_payment_difference_handling    :898-904
//
// The functions decide field values; batches, searches and record access are
// the caller's.

// ---------------------------------------------------------------------------
// _from_sibling_companies (account_payment_register.py:321-327)
// ---------------------------------------------------------------------------

/**
 * _from_sibling_companies (account_payment_register.py:321-327): entries of
 * several companies that do not share a common root company among them.
 */
export function isFromSiblingCompanies(
  companyIds: readonly bigint[],
  rootId: bigint | null,
): boolean {
  return companyIds.length > 1 && (rootId == null || !companyIds.includes(rootId));
}

// ---------------------------------------------------------------------------
// _get_wizard_values_from_batch (account_payment_register.py:294-319)
// ---------------------------------------------------------------------------

export interface RegisterLineResiduals {
  readonly amountResidual: number;
  readonly amountResidualCurrency: number;
}

export interface WizardValuesInput {
  /** Lines of the batch. */
  readonly lines: readonly RegisterLineResiduals[];
  /** The batch company chosen by the caller (the shallowest company). */
  readonly companyId: bigint;
  readonly companyCurrencyId: bigint;
  /** The payment values currency. */
  readonly paymentCurrencyId: bigint;
  readonly partnerId: bigint | null;
  readonly partnerType: string | null;
  readonly paymentType: string;
}

export interface WizardValues {
  readonly companyId: bigint;
  readonly partnerId: bigint | null;
  readonly partnerType: string | null;
  readonly paymentType: string;
  readonly sourceCurrencyId: bigint;
  readonly sourceAmount: number;
  readonly sourceAmountCurrency: number;
}

const sum = (values: readonly number[]): number =>
  values.reduce((total, value) => total + value, 0);

/**
 * _get_wizard_values_from_batch (account_payment_register.py:294-319): the
 * source amount is the absolute company-currency residual of the batch; the
 * source amount in currency is the same when the payment currency is the
 * company currency, else the absolute residual in that currency.
 */
export function computeRegisterWizardValues(input: WizardValuesInput): WizardValues {
  const sourceAmount = Math.abs(sum(input.lines.map((line) => line.amountResidual)));
  const sourceAmountCurrency =
    input.paymentCurrencyId === input.companyCurrencyId
      ? sourceAmount
      : Math.abs(sum(input.lines.map((line) => line.amountResidualCurrency)));
  return {
    companyId: input.companyId,
    partnerId: input.partnerId,
    partnerType: input.partnerType,
    paymentType: input.paymentType,
    sourceCurrencyId: input.paymentCurrencyId,
    sourceAmount,
    sourceAmountCurrency,
  };
}

// ---------------------------------------------------------------------------
// _get_batch_journal (account_payment_register.py:220-260)
// ---------------------------------------------------------------------------

export interface BatchJournalCandidate {
  readonly id: bigint;
  /** The journal currency equals the payment currency. */
  readonly matchesCurrency: boolean;
  /** The journal bank account equals the batch partner bank. */
  readonly matchesPartnerBank: boolean;
}

/**
 * _get_batch_journal (account_payment_register.py:220-260): among the company
 * bank/cash/credit journals already available to the wizard, prefer a journal
 * matching both the payment currency and the partner bank, then the partner
 * bank, then the currency, then any. The candidates keep Odoo's journal order.
 */
export function selectBatchJournal(
  journals: readonly BatchJournalCandidate[],
  hasPartnerBank: boolean,
): bigint | null {
  const preferences: readonly ((journal: BatchJournalCandidate) => boolean)[] = hasPartnerBank
    ? [
        (journal) => journal.matchesCurrency && journal.matchesPartnerBank,
        (journal) => journal.matchesPartnerBank,
        (journal) => journal.matchesCurrency,
        () => true,
      ]
    : [(journal) => journal.matchesCurrency, () => true];
  for (const matches of preferences) {
    const journal = journals.find(matches);
    if (journal) {
      return journal.id;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// _compute_journal_id (account_payment_register.py:529-545)
// ---------------------------------------------------------------------------

export interface RegisterJournalInput {
  readonly currentJournalId: bigint | null;
  readonly availableJournalIds: readonly bigint[];
  /** The journals of the moves' preferred payment method lines. */
  readonly preferredJournalIds: readonly bigint[];
  readonly canEditWizard: boolean;
  /** The first batch journal when the wizard is editable; null otherwise. */
  readonly batchJournalId: bigint | null;
  /** Company bank/cash/credit journals restricted to the available ones, in search order. */
  readonly orderedCompanyJournals: readonly bigint[];
}

/**
 * _compute_journal_id (account_payment_register.py:529-545): an available
 * journal is kept; else the single preferred journal of the moves wins; else
 * an editable wizard takes its batch journal and a non-editable one the first
 * available company journal.
 */
export function computeRegisterJournalId(input: RegisterJournalInput): bigint | null {
  if (
    input.currentJournalId != null &&
    input.availableJournalIds.includes(input.currentJournalId)
  ) {
    return input.currentJournalId;
  }
  if (input.preferredJournalIds.length === 1) {
    return input.preferredJournalIds[0];
  }
  if (input.canEditWizard) {
    return input.batchJournalId;
  }
  return input.orderedCompanyJournals[0] ?? null;
}

// ---------------------------------------------------------------------------
// _compute_payment_method_line_id (account_payment_register.py:583-602)
// ---------------------------------------------------------------------------

export interface RegisterPaymentMethodLine {
  readonly id: bigint;
  readonly originId: bigint | null;
}

export interface RegisterPaymentMethodLineInput {
  readonly hasJournal: boolean;
  /** The journal's available payment method lines for the payment type, in order. */
  readonly availableLines: readonly RegisterPaymentMethodLine[];
  readonly currentLineId: bigint | null;
  /** The moves' preferred payment method line ids. */
  readonly preferredLineIds: readonly bigint[];
}

/**
 * _compute_payment_method_line_id (account_payment_register.py:583-602): an
 * available current line is kept; else the single preferred line when it is
 * available; else the first available line's stored origin; else no line.
 */
export function computeRegisterPaymentMethodLineId(
  input: RegisterPaymentMethodLineInput,
): bigint | null {
  if (!input.hasJournal || input.availableLines.length === 0) {
    return null;
  }
  const availableIds = input.availableLines.map((line) => line.id);
  if (input.currentLineId != null && availableIds.includes(input.currentLineId)) {
    return input.currentLineId;
  }
  if (input.preferredLineIds.length === 1 && availableIds.includes(input.preferredLineIds[0])) {
    return input.preferredLineIds[0];
  }
  return input.availableLines[0].originId;
}

// ---------------------------------------------------------------------------
// _compute_currency_id (account_payment_register.py:514-519)
// ---------------------------------------------------------------------------

export interface RegisterCurrencyInput {
  readonly journalCurrencyId: bigint | null;
  readonly sourceCurrencyId: bigint | null;
  /** The moves' currency ids, unique. */
  readonly moveCurrencyIds: readonly bigint[];
  readonly companyCurrencyId: bigint;
}

/**
 * _compute_currency_id (account_payment_register.py:514-519): the journal
 * currency, else the source currency, else the moves' shared currency (the
 * company currency when the moves disagree).
 */
export function computeRegisterCurrencyId(input: RegisterCurrencyInput): bigint {
  const sharedCurrencyId =
    input.moveCurrencyIds.length === 1 ? input.moveCurrencyIds[0] : input.companyCurrencyId;
  return input.journalCurrencyId ?? input.sourceCurrencyId ?? sharedCurrencyId;
}

// ---------------------------------------------------------------------------
// _compute_communication (account_payment_register.py:493-503)
// ---------------------------------------------------------------------------

export interface RegisterMoveLabel {
  /** The move payment reference, else its ref, else its name; null when all are empty. */
  readonly label: string | null;
  readonly isOutbound: boolean;
}

/**
 * _compute_communication (account_payment_register.py:493-503): one move gives
 * its label; several outbound moves give their sorted unique labels joined by
 * ', '; otherwise the company's next batch communication is used.
 */
export function computeRegisterCommunication(
  moves: readonly RegisterMoveLabel[],
  batchCommunication: string,
): string | null {
  if (moves.length === 1) {
    return moves[0].label;
  }
  if (moves.some((move) => move.isOutbound)) {
    const labels = [
      ...new Set(moves.map((move) => move.label).filter((label): label is string => !!label)),
    ].sort();
    return labels.join(', ');
  }
  return batchCommunication;
}

// ---------------------------------------------------------------------------
// _compute_group_payment (account_payment_register.py:505-512)
// ---------------------------------------------------------------------------

/**
 * _compute_group_payment (account_payment_register.py:505-512): an editable
 * wizard groups by default when the first batch covers a single move.
 */
export function computeRegisterGroupPayment(
  canEditWizard: boolean,
  firstBatchMoveCount: number,
): boolean {
  return canEditWizard && firstBatchMoveCount === 1;
}
