/**
 * Pre-send validation added by the e-invoo provider.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo/models/account_move.py:74-87,313-325` and
 * `l10n_gr_edi/utils.py:27-29`.
 */
import type { MydataMoveState } from './documents';

/** An actionable error entry; Odoo also adds `action_text` and an action. */
export interface PreErrorEntry {
  message: string;
}

const ATHENS_DATE = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Athens',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/**
 * Current date in Greece, as `YYYY-MM-DD`.
 *
 * Odoo 20 `account_move.py:78`: `fields.Date.context_today` with
 * `tz='Europe/Athens'` converts the current UTC instant to Athens wall time
 * and keeps its date. The timestamp is a parameter so the decision is pure.
 */
export function greeceToday(now: Date): string {
  const parts = new Map(ATHENS_DATE.formatToParts(now).map((part) => [part.type, part.value]));
  return `${parts.get('year')}-${parts.get('month')}-${parts.get('day')}`;
}

/** The e-invoo issue-date error, or `null` when the check passes. */
export interface IssueDateError {
  key: 'l10n_gr_edi_invalid_issue_date';
  entry: PreErrorEntry;
}

/**
 * Accounting date must be today in Greece for newly issued sale invoices.
 *
 * Odoo 20 `account_move.py:74-87` (`_l10n_gr_edi_get_pre_error_dict`
 * extension): for sale documents (receipts included) that are not already
 * `invoice_pending`, an accounting date different from the current Greek date
 * adds `l10n_gr_edi_invalid_issue_date`. `date` is the move's accounting date
 * as `YYYY-MM-DD`.
 */
export function invalidIssueDateError(input: {
  isSale: boolean;
  state: MydataMoveState;
  date: string;
  greeceToday: string;
}): IssueDateError | null {
  if (!input.isSale || input.state === 'invoice_pending' || input.date === input.greeceToday) {
    return null;
  }
  return {
    key: 'l10n_gr_edi_invalid_issue_date',
    entry: {
      message:
        `The accounting date must be ${input.greeceToday}, the current date in Greece, ` +
        'to issue this invoice electronically.',
    },
  };
}

/**
 * Join the messages of an actionable error dictionary.
 *
 * Odoo 20 `l10n_gr_edi/utils.py:27-29` (`get_pre_error_string`): values in
 * insertion order, newline separated.
 */
export function getPreErrorString(preError: Record<string, PreErrorEntry>): string {
  return Object.values(preError)
    .map((error) => error.message)
    .join('\n');
}

/** One move considered by `l10n_gr_edi_try_send_invoices`. */
export interface TrySendMove {
  /** `l10n_gr_edi_enable_send_invoices`, Odoo's `filtered()` criterion. */
  enabled: boolean;
  /** The move's pre-error dictionary. */
  preErrors: Record<string, PreErrorEntry>;
}

/** What `l10n_gr_edi_try_send_invoices` does with each move. */
export interface TrySendPlan {
  /** Moves for which an error document is created, with its message. */
  errorDocuments: { index: number; message: string }[];
  /** Indexes of the moves to send. */
  validIndexes: number[];
}

/**
 * Split enabled moves into pre-error documents and sendable ones.
 *
 * Odoo 20 `account_move.py:313-325` (`l10n_gr_edi_try_send_invoices`): only
 * moves with `l10n_gr_edi_enable_send_invoices` are considered; a non-empty
 * pre-error dictionary creates an error document whose message is
 * `get_pre_error_string`, the others are sent. Indexes refer to the input.
 */
export function planTrySend(moves: readonly TrySendMove[]): TrySendPlan {
  const plan: TrySendPlan = { errorDocuments: [], validIndexes: [] };
  moves.forEach((move, index) => {
    if (!move.enabled) {
      return;
    }
    if (Object.keys(move.preErrors).length > 0) {
      plan.errorDocuments.push({ index, message: getPreErrorString(move.preErrors) });
    } else {
      plan.validIndexes.push(index);
    }
  });
  return plan;
}
