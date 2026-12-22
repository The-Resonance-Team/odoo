// Pure ZATCA base-line selection.
// Source: odoo-old/addons/l10n_sa_edi/models/account_edi_xml_ubl_21_zatca.py
//   _add_invoice_base_lines_vals :13-42
//   _add_invoice_line_nodes     :162-201

/** A base line as far as ZATCA cares here: its record's downpayment lines. */
export interface DownpaymentBaseLineRef {
  /** `base_line['record']._get_downpayment_lines()` is truthy. */
  readonly isDownpaymentLine: boolean;
}

/**
 * The base-line filter of _add_invoice_base_lines_vals
 * (account_edi_xml_ubl_21_zatca.py:16-24): a final invoice drops the
 * prepayment lines, a downpayment invoice keeps everything.
 */
export function filterFinalInvoiceBaseLines<T extends DownpaymentBaseLineRef>(
  baseLines: readonly T[],
  isDownpaymentInvoice: boolean,
): T[] {
  if (isDownpaymentInvoice) {
    return [...baseLines];
  }
  return baseLines.filter((baseLine) => !baseLine.isDownpaymentLine);
}

/** A move carrying a downpayment line, as `move_id` exposes it. */
export interface PrepaymentMoveRef {
  readonly moveType: string;
  readonly paymentState: string;
}

/**
 * The prepayment moves of _add_invoice_base_lines_vals
 * (account_edi_xml_ubl_21_zatca.py:27-34): a downpayment invoice has none; a
 * final invoice keeps the out_invoice moves, and when at least one is not
 * reversed only the non-reversed ones.
 */
export function prepaymentMovesForInvoice<T extends PrepaymentMoveRef>(
  downpaymentLineMoves: readonly T[],
  isDownpaymentInvoice: boolean,
): T[] {
  if (isDownpaymentInvoice) {
    return [];
  }
  const prepaymentMoves = downpaymentLineMoves.filter((move) => move.moveType === 'out_invoice');
  const nonReversed = prepaymentMoves.filter((move) => move.paymentState !== 'reversed');
  return nonReversed.length ? nonReversed : prepaymentMoves;
}

export interface NumberedLine<T> {
  readonly index: number;
  readonly baseLine: T;
}

export interface NumberedPrepayment<T> {
  readonly index: number;
  readonly prepaymentMove: T;
}

/**
 * Line numbering of _add_invoice_line_nodes (account_edi_xml_ubl_21_zatca.py:172-201):
 * the regular lines are numbered first, then one line per prepayment move.
 */
export function numberInvoiceLines<T, P>(
  baseLines: readonly T[],
  prepaymentMoves: readonly P[],
): {
  readonly lines: readonly NumberedLine<T>[];
  readonly prepayments: readonly NumberedPrepayment<P>[];
} {
  let lineIndex = 1;
  const lines = baseLines.map((baseLine) => ({ index: lineIndex++, baseLine }));
  const prepayments = prepaymentMoves.map((prepaymentMove) => ({
    index: lineIndex++,
    prepaymentMove,
  }));
  return { lines, prepayments };
}
