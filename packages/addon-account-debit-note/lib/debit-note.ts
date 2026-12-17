// Pure port of account_debit_note/account.move and the debit note wizard decisions.
//
// Source: odoo-old/addons/account_debit_note/models/account_move.py and
// wizard/account_debit_note.py (Odoo 20 @ 67611077d3ee). Recordsets, ORM
// writes, copies and the window action response stay in the caller: these
// functions decide validation, computed values and the default values of the
// debit note.

/**
 * `account.move.is_refund`
 * (addons/account/models/account_move.py:7424-7425).
 */
export function isRefundMoveType(moveType: string): boolean {
  return moveType === 'out_refund' || moveType === 'in_refund';
}

/**
 * `account.move.is_invoice(include_receipts)`
 * (addons/account/models/account_move.py:7387-7388): a sale or purchase
 * document, optionally including receipts.
 */
export function isInvoiceMoveType(moveType: string, includeReceipts = false): boolean {
  const sale = ['out_invoice', 'out_refund'].concat(includeReceipts ? ['out_receipt'] : []);
  const purchase = ['in_invoice', 'in_refund'].concat(includeReceipts ? ['in_receipt'] : []);
  return sale.includes(moveType) || purchase.includes(moveType);
}

export interface DebitMoveFacts {
  readonly moveType: string;
  readonly state: string;
  /** `debit_origin_id` is set. */
  readonly hasDebitOrigin: boolean;
}

/**
 * `default_get` (wizard/account_debit_note.py:31-41): only posted moves, not
 * already linked to a debit note, and of an invoice or refund type. Returns
 * the first message or null; the caller raises it.
 */
export function checkDebitMoves(moves: readonly DebitMoveFacts[]): string | null {
  if (moves.some((move) => move.state !== 'posted')) {
    return 'You can only debit posted moves.';
  }
  if (moves.some((move) => move.hasDebitOrigin)) {
    return "You can't make a debit note for an invoice that is already linked to a debit note.";
  }
  if (
    moves.some(
      (move) => !['out_invoice', 'in_invoice', 'out_refund', 'in_refund'].includes(move.moveType),
    )
  ) {
    return 'You can make a debit note only for a Customer Invoice, a Customer Credit Note, a Vendor Bill or a Vendor Credit Note.';
  }
  return null;
}

/**
 * `_compute_from_moves` (:43-47): the shared move type, or null when the
 * selected moves differ. Odoo indexes an empty selection (IndexError); the
 * wizard always has moves, so this port returns null for it.
 */
export function computeDebitMoveType(moveTypes: readonly string[]): string | null {
  if (moveTypes.length === 0) {
    return null;
  }
  const [first] = moveTypes;
  if (moveTypes.length === 1 || moveTypes.every((moveType) => moveType === first)) {
    return first;
  }
  return null;
}

/**
 * `_compute_journal_type` (:49-52): purchase for vendor bills and refunds,
 * sale otherwise (Odoo's `or 'sale'` also covers an unset type).
 */
export function computeDebitJournalType(moveType: string | null): 'purchase' | 'sale' {
  return moveType === 'in_refund' || moveType === 'in_invoice' ? 'purchase' : 'sale';
}

export interface DebitOriginMove {
  readonly id: number;
  readonly moveType: string;
  readonly name: string | null;
  /** `move.date`. */
  readonly date: string | null;
  readonly journalId: number | null;
}

export interface PrepareDebitOptions {
  /** Wizard date; falls back to the move date. */
  readonly date: string | null;
  readonly reason: string | null;
  readonly journalId: number | null;
  readonly copyLines: boolean;
}

export interface DebitDefaultValues {
  readonly ref: string | null;
  readonly date: string | null;
  readonly invoiceDate: string | null;
  readonly journalId: number | null;
  readonly invoicePaymentTermId: null;
  readonly debitOriginId: number;
  readonly moveType: string;
  /** The (5, 0, 0) command that clears the copied lines. */
  readonly lineIds: readonly [5, 0, 0] | null;
}

/**
 * `_prepare_default_values` (:54-70): the copy defaults. A refund becomes the
 * matching invoice type, the origin is linked, and lines are cleared unless
 * copy_lines is set on a non-refund move.
 */
export function prepareDebitDefaultValues(
  move: DebitOriginMove,
  options: PrepareDebitOptions,
): DebitDefaultValues {
  let moveType: string;
  if (isRefundMoveType(move.moveType)) {
    moveType = move.moveType === 'in_refund' ? 'in_invoice' : 'out_invoice';
  } else {
    moveType = move.moveType;
  }
  const date = options.date || move.date;
  return {
    ref: options.reason ? `${move.name ?? 'False'}, ${options.reason}` : move.name,
    date,
    invoiceDate: isInvoiceMoveType(move.moveType, true) ? date : null,
    journalId: options.journalId || move.journalId || null,
    invoicePaymentTermId: null,
    debitOriginId: move.id,
    moveType,
    lineIds: !options.copyLines || isRefundMoveType(move.moveType) ? [5, 0, 0] : null,
  };
}

export type DebitActionDomain = readonly (readonly [
  field: string,
  operator: string,
  value: unknown,
])[];

export type DebitAction =
  | {
      readonly name: string;
      readonly type: 'ir.actions.act_window';
      readonly resModel: 'account.move';
      readonly context: { readonly defaultMoveType: string | null };
      readonly viewMode: 'form';
      readonly resId: number;
    }
  | {
      readonly name: string;
      readonly type: 'ir.actions.act_window';
      readonly resModel: 'account.move';
      readonly context: { readonly defaultMoveType: string | null };
      readonly viewMode: 'list,form';
      readonly domain: DebitActionDomain;
    };

/**
 * `create_debit` (:72-96): one new move opens the form, several open a list
 * filtered on them. The default move type is the last prepared one, like
 * Odoo's loop variable.
 */
export function buildDebitAction(input: {
  readonly newMoveIds: readonly number[];
  readonly defaultMoveType: string | null;
}): DebitAction {
  const base = {
    name: 'Debit Notes',
    type: 'ir.actions.act_window' as const,
    resModel: 'account.move' as const,
    context: { defaultMoveType: input.defaultMoveType },
  };
  if (input.newMoveIds.length === 1) {
    return { ...base, viewMode: 'form', resId: input.newMoveIds[0] };
  }
  return {
    ...base,
    viewMode: 'list,form',
    domain: [['id', 'in', input.newMoveIds]],
  };
}
