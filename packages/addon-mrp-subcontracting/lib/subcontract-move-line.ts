// Pure port of Odoo 20 mrp_subcontracting stock.move.line triggers.
// Source: odoo-old/addons/mrp_subcontracting/models/stock_move_line.py (pinned
// 67611077d3ee). The ORM writes and the production synchronization stay with
// the caller; these helpers decide when it runs and how the warning reads.

/**
 * The write trigger (stock_move_line.py:22-26): a quantity or lot change
 * outside the subcontracting context synchronizes the subcontract productions.
 */
export function shouldSyncSubcontractProductionsOnWrite(
  mrpSubcontractingContext: boolean,
  hasQuantity: boolean,
  hasLotId: boolean,
): boolean {
  return !mrpSubcontractingContext && (hasQuantity || hasLotId);
}

export interface SerialWarningInput {
  /** The onchange returned a result with a warning. */
  readonly hasWarning: boolean;
  /** The written lot name, empty when none. */
  readonly lotName: string;
  /** The previous source location is_subcontract(). */
  readonly locationIsSubcontract: boolean;
}

/**
 * _onchange_serial_number (stock_move_line.py:10-19): the source location is
 * kept and the warning adapted when no lot name was given at a subcontracting
 * location.
 */
export function shouldAdjustSerialWarning(input: SerialWarningInput): boolean {
  return input.hasWarning && input.lotName.length === 0 && input.locationIsSubcontract;
}

/**
 * The message rewrite of _onchange_serial_number: the first paragraph of the
 * base warning, then the translated subcontracting advice.
 */
export function adjustSerialWarningMessage(message: string, subcontractingAdvice: string): string {
  return message.split('\n\n')[0] + '\n\n' + subcontractingAdvice;
}
