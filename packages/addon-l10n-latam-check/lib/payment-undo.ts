// Undo guard of Odoo 20 `l10n_latam_check`: a payment can only be canceled or
// reset to draft when nothing more recent happened to its checks.
// Source: odoo-old/addons/l10n_latam_check/models/account_payment.py.

export interface UndoPaymentRef {
  readonly id: bigint;
  readonly state: string;
}

export interface CheckOperationRef {
  readonly id: bigint;
  readonly displayName: string;
}

export interface CheckWithOperations {
  readonly displayName: string;
  /** `check._get_operations()`, already sorted oldest first. */
  readonly operations: readonly CheckOperationRef[];
}

export interface LaterOperationInput {
  /** The payments the user is canceling or resetting. */
  readonly payments: readonly UndoPaymentRef[];
  /** The checks linked to those payments (new and moved checks together). */
  readonly checks: readonly CheckWithOperations[];
}

export interface BlockedOperation {
  readonly checkDisplayName: string;
  readonly operationDisplayName: string;
}

/**
 * `_check_no_later_operation` (account_payment.py:143-155): the operations that
 * would be left behind a later one. Odoo only considers payments that are not
 * draft or canceled, removes them from each check's chain, and requires what
 * remains to be the beginning of the chain.
 */
export function blockedLaterOperations(input: LaterOperationInput): BlockedOperation[] {
  const undoneIds = new Set(
    input.payments
      .filter((payment) => payment.state !== 'draft' && payment.state !== 'canceled')
      .map((payment) => payment.id),
  );
  const blocked: BlockedOperation[] = [];
  for (const check of input.checks) {
    const remaining = check.operations.filter((operation) => !undoneIds.has(operation.id));
    const isPrefix = remaining.every(
      (operation, index) => operation.id === check.operations[index]?.id,
    );
    if (!isPrefix) {
      const later = remaining[remaining.length - 1];
      blocked.push({
        checkDisplayName: check.displayName,
        operationDisplayName: later.displayName,
      });
    }
  }
  return blocked;
}

/**
 * `_check_no_later_operation` message (account_payment.py:156-161): the
 * UserError raised for blocked undos, else null.
 */
export function laterOperationError(input: LaterOperationInput): string | null {
  const blocked = blockedLaterOperations(input);
  if (blocked.length === 0) return null;
  const lines = blocked.map(
    (entry) => `* ${entry.checkDisplayName} (${entry.operationDisplayName})`,
  );
  return `You can't cancel or re-open a payment if its checks have been moved by a later operation. Please undo that operation first.\nChecks:\n${lines.join('\n')}`;
}
