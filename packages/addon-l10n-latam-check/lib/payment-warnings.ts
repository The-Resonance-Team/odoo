// Warning and blocking-message decisions of Odoo 20 `l10n_latam_check`.
// Source: odoo-old/addons/l10n_latam_check/models/account_payment.py.

import { isCurrencyZero } from '@odoo/pkg-currency';

import { isLatamCheckPayment } from './payment-methods';
import type { CheckIssueState } from './types';

/** account_payment.py:96 */
export const CHECK_CURRENCY_MISMATCH_MESSAGE =
  'The currency of the payment and the currency of the check must be the same.';

/** account_payment.py:99-100, including Odoo's double space after "payment". */
export const CHECK_AMOUNT_MISMATCH_MESSAGE =
  'The amount of the payment  does not match the amount of the selected check. ' +
  'Please try to deselect and select the check again.';

/** One check as the blocking-message decisions read it. */
export interface WarningCheckFacts {
  readonly displayName: string;
  readonly currencyId: bigint | null;
  readonly amount: number;
  /** `payment_id.state`. */
  readonly paymentState: string;
  /** `current_journal_id`; null is Odoo's empty journal recordset. */
  readonly currentJournalId: bigint | null;
  /** `_get_last_operation()[0].date`; null when there is no operation. */
  readonly lastOperationDate: string | null;
  /** `_get_last_operation().display_name`; null when there is no operation. */
  readonly lastOperationDisplayName: string | null;
}

export interface BlockingWarningInput {
  readonly state: string;
  readonly paymentMethodCode: string | null;
  readonly paymentType: string | null;
  readonly currencyId: bigint | null;
  readonly amount: number;
  /** `currency_id.rounding`, used by `is_zero`. */
  readonly currencyRounding: number;
  readonly journalId: bigint | null;
  /** `payment.date`; null is Odoo False. */
  readonly date: string | null;
  /** `fields.Datetime.now()` fallback, as a sortable timestamp. */
  readonly now: string;
  readonly isTransfer: boolean;
  /** `_get_latam_checks()`. */
  readonly checks: readonly WarningCheckFacts[];
  /** `l10n_latam_move_check_ids`. */
  readonly moveChecks: readonly WarningCheckFacts[];
  /** `format_date(env, date)`; Odoo uses the user's locale. */
  readonly formatDate: (date: string) => string;
}

/** Python `repr` of a list of strings, for Odoo's `%s` of a mapped list. */
function pythonListRepr(values: readonly string[]): string {
  const items = values.map((value) => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`);
  return `[${items.join(', ')}]`;
}

function movedByAnotherPaymentMessage(): string {
  return 'Some checks are not anymore in journal, it seems it has been moved by another payment.';
}

function alreadyInHandMessage(displayNames: readonly string[]): string {
  return `Some checks are already in hand and can't be received again. Checks: ${displayNames.join(', ')}`;
}

function notPostedMessage(displayNames: readonly string[]): string {
  // Odoo passes mapped('display_name') - a Python list - to %s (account_payment.py:104-107).
  return `Selected checks "${pythonListRepr(displayNames)}" are not posted`;
}

function priorOperationMessage(input: {
  readonly date: string;
  readonly lastOperationDisplayName: string | null;
  readonly formatDate: (date: string) => string;
}): string {
  const lastOperation = input.lastOperationDisplayName ?? 'False';
  return (
    "It seems you're trying to move a check with a date " +
    `(${input.formatDate(input.date)}) prior to last operation done with the check (${lastOperation}). ` +
    'This may be wrong, please double check it. By continue, the last operation on ' +
    `the check will remain being ${lastOperation}`
  );
}

/**
 * `_get_blocking_l10n_latam_warning_msg` (account_payment.py:92-133) for one
 * payment: the draft check payment's currency and amount mismatches, the
 * moved-check position warnings and the out-of-order date warnings. The ORM
 * filter, the searches and the translation are the caller's.
 */
export function blockingWarningMessages(input: BlockingWarningInput): string[] {
  if (input.state !== 'draft' || !isLatamCheckPayment(input.paymentMethodCode)) {
    return [];
  }
  const messages: string[] = [];
  if (input.checks.some((check) => check.currencyId !== input.currencyId)) {
    messages.push(CHECK_CURRENCY_MISMATCH_MESSAGE);
  }
  const checksTotal = input.checks.reduce((total, check) => total + check.amount, 0);
  if (!isCurrencyZero(checksTotal - input.amount, input.currencyRounding)) {
    messages.push(CHECK_AMOUNT_MISMATCH_MESSAGE);
  }
  if (isLatamCheckPayment(input.paymentMethodCode, 'move_check')) {
    if (input.moveChecks.some((check) => check.paymentState === 'draft')) {
      messages.push(
        notPostedMessage(
          input.moveChecks
            .filter((check) => check.paymentState === 'draft')
            .map((check) => check.displayName),
        ),
      );
    } else if (
      input.paymentType === 'outbound' &&
      input.moveChecks.some((check) => check.currentJournalId !== input.journalId)
    ) {
      messages.push(movedByAnotherPaymentMessage());
    } else if (
      input.paymentType === 'inbound' &&
      !input.isTransfer &&
      input.moveChecks.some((check) => check.currentJournalId !== null)
    ) {
      messages.push(alreadyInHandMessage(input.moveChecks.map((check) => check.displayName)));
    }
    for (const check of input.moveChecks) {
      const date = input.date ?? input.now;
      if (check.lastOperationDate !== null && check.lastOperationDate > date) {
        messages.push(
          priorOperationMessage({
            date,
            lastOperationDisplayName: check.lastOperationDisplayName,
            formatDate: input.formatDate,
          }),
        );
      }
    }
  }
  return messages;
}

/**
 * `_compute_l10n_latam_check_warning_msg` message join
 * (account_payment.py:218): a bullet list, or null for Odoo False.
 */
export function formatWarningMessage(messages: readonly string[]): string | null {
  return messages.length ? `* ${messages.join('\n* ')}` : null;
}

/**
 * The duplicate-check warning of `_compute_l10n_latam_check_warning_msg`
 * (account_payment.py:197-217). The search is the caller's; it passes the
 * display names it found.
 */
export function duplicateCheckWarning(displayNames: readonly string[]): string | null {
  if (!displayNames.length) return null;
  return (
    'Other checks were found with same number, issuer and bank. Please double check you are not ' +
    'encoding the same check more than once. List of other payments/checks: ' +
    displayNames.join(', ')
  );
}

export interface CheckWarningMessageInput {
  readonly paymentMethodCode: string | null;
  readonly blockingMessages: readonly string[];
  readonly duplicateCheckDisplayNames: readonly string[];
}

/**
 * `_compute_l10n_latam_check_warning_msg` (account_payment.py:182-218) for one
 * payment: null when the method is not a check method, else the blocking
 * messages plus the new-third-party duplicate warning, as a bullet list.
 */
export function checkWarningMessage(input: CheckWarningMessageInput): string | null {
  if (!isLatamCheckPayment(input.paymentMethodCode)) return null;
  const messages = [...input.blockingMessages];
  if (input.paymentMethodCode === 'new_third_party_checks') {
    const duplicate = duplicateCheckWarning(input.duplicateCheckDisplayNames);
    if (duplicate) messages.push(duplicate);
  }
  return formatWarningMessage(messages);
}

export interface IssueStateCheck {
  readonly name: string | null;
  readonly issueState: CheckIssueState | null;
}

/**
 * `_get_reconciled_checks_error` (account_payment.py:135-141): a payment with a
 * debited or voided check cannot be canceled or reopened. Returns the UserError
 * message.
 */
export function reconciledChecksError(checks: readonly IssueStateCheck[]): string | null {
  const reconciled = checks.filter(
    (check) => check.issueState === 'debited' || check.issueState === 'voided',
  );
  if (!reconciled.length) return null;
  const lines = reconciled
    .map((check) => `* ${check.name ?? 'False'} (${check.issueState})`)
    .join('\n');
  return (
    "You can't cancel or re-open a payment with checks if some check has been debited or been voided. " +
    `Checks:\n${lines}`
  );
}
