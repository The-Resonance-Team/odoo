// Pure port of snailmail_account/account.move.send invalid-address alert.
// Source: odoo-old/addons/snailmail_account/models/account_move_send.py:12-29
// (Odoo 20 @ 67611077d3ee). Recordsets and the action builder stay in the
// caller: this function decides the alert payload.

export interface SnailmailMove {
  readonly id: bigint;
  readonly name: string;
  /** 'snailmail' is present in this move's sending_methods. */
  readonly hasSnailmailSending: boolean;
  /** snailmail.letter._is_valid_address(move.partner_id). */
  readonly hasValidAddress: boolean;
}

export interface SnailmailInvalidAddressAlert {
  readonly key: 'snailmail_account_partner_invalid_address';
  readonly level: 'danger' | 'warning';
  readonly message: string;
  readonly actionText: string;
  readonly actionName: string;
  readonly invalidMoveIds: readonly bigint[];
  readonly invalidMoveNames: readonly string[];
}

/**
 * _get_alerts (:12-29): when snailmail is selected for moves whose partner has
 * no valid address, warn and point at those invoices. A single invalid move is
 * danger, several are a warning. Returns null when no move is invalid.
 */
export function buildInvalidAddressAlert(
  moves: readonly SnailmailMove[],
): SnailmailInvalidAddressAlert | null {
  const invalid = moves.filter((move) => move.hasSnailmailSending && !move.hasValidAddress);
  if (invalid.length === 0) {
    return null;
  }
  return {
    key: 'snailmail_account_partner_invalid_address',
    level: invalid.length === 1 ? 'danger' : 'warning',
    message:
      'The partners on the following invoices have no valid address, ' +
      'so those invoices will not be sent: ' +
      invalid.map((move) => move.name).join(', '),
    actionText: 'View Invoice(s)',
    actionName: 'Check Invoice(s)',
    invalidMoveIds: invalid.map((move) => move.id),
    invalidMoveNames: invalid.map((move) => move.name),
  };
}
