// Pure port of the stock e-waybill validation checks and action guards.
// Sources: odoo-old/addons/l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:109-178
// and the inherited base checks in
// odoo-old/addons/l10n_in_ewaybill/models/l10n_in_ewaybill.py:280-309,352-359
// (Odoo 20 @ 67611077d3ee).
import { extractDigits } from './values';

/** `stock.picking.state` selection labels (stock/models/stock_picking.py:54-61). */
export const STOCK_PICKING_STATE_LABELS: Readonly<Record<string, string>> = {
  draft: 'Draft',
  waiting: 'Waiting Another Operation',
  confirmed: 'Waiting',
  assigned: 'Ready',
  done: 'Done',
  cancel: 'Cancelled',
};

/** `account.move.state` selection labels. */
const ACCOUNT_MOVE_STATE_LABELS: Readonly<Record<string, string>> = {
  draft: 'Draft',
  posted: 'Posted',
  cancel: 'Cancelled',
};

export interface StockEwaybillLine {
  /** `product_id.name` */
  readonly productName: string | null;
  /** `product_id.l10n_in_hsn_code` */
  readonly hsnCode: string | null;
}

/**
 * `_check_lines` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:146-166) for
 * a picking: every move product's HSN digits must be present and numeric. The
 * digits are extracted first, so the invalid branch only triggers for an HSN
 * that extracts to non-digits, which the Odoo regex cannot produce.
 */
export function checkStockEwaybillLines(moves: readonly StockEwaybillLine[]): string[] {
  const messages: string[] = [];
  for (const move of moves) {
    const hsnCode = extractDigits(move.hsnCode);
    if (!hsnCode) {
      messages.push(`HSN code is not set in product ${move.productName ?? ''}`);
    } else if (!/^[0-9]+$/.test(hsnCode)) {
      messages.push(`Invalid HSN Code (${hsnCode}) in product ${move.productName ?? ''}`);
    }
  }
  return messages;
}

export interface StockEwaybillStateInput {
  /** `account_move_id.state`; null when no move is linked (the base branch) */
  readonly accountMoveState?: string | null;
  /** `picking_id.state`; null when no picking is linked */
  readonly pickingState?: string | null;
  /** `_is_incoming()` */
  readonly isIncoming?: boolean;
}

/**
 * `_check_state` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:168-178) on
 * top of the base (l10n_in_ewaybill.py:352-359): a linked move must be posted,
 * and a picking must be done for an outgoing transfer or done/ready for an
 * incoming one.
 */
export function checkEwaybillState(input: StockEwaybillStateInput): string[] {
  const messages: string[] = [];
  if (input.accountMoveState && input.accountMoveState !== 'posted') {
    const label = ACCOUNT_MOVE_STATE_LABELS[input.accountMoveState] ?? input.accountMoveState;
    messages.push(`An E-waybill cannot be generated for a ${label} move.`);
  }
  const pickingState = input.pickingState;
  if (pickingState == null) return messages;
  const isIncoming = input.isIncoming ?? false;
  const invalid =
    (!isIncoming && pickingState !== 'done') ||
    (isIncoming && pickingState !== 'done' && pickingState !== 'assigned');
  if (invalid) {
    const label = STOCK_PICKING_STATE_LABELS[pickingState] ?? pickingState;
    messages.push(`An E-waybill cannot be generated for a ${label} document.`);
  }
  return messages;
}

export interface ResetToPendingValues {
  readonly name: null;
  readonly state: 'pending';
  readonly cancelReason: null;
  readonly cancelRemarks: null;
}

export type ResetToPendingDecision =
  | { readonly allowed: true; readonly values: ResetToPendingValues }
  | { readonly allowed: false; readonly error: string };

/**
 * `action_reset_to_pending` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:109-123):
 * with a picking only a cancelled e-waybill or a challan may reset, clearing
 * the number and cancellation data. Without one the base rule
 * (l10n_in_ewaybill.py:292-301) requires a cancelled e-waybill.
 */
export function resetToPendingDecision(input: {
  readonly hasPicking: boolean;
  readonly state: string;
}): ResetToPendingDecision {
  if (input.hasPicking) {
    if (input.state !== 'cancel' && input.state !== 'challan') {
      return {
        allowed: false,
        error: 'Only Delivery Challan and Cancelled E-waybill can be reset to pending.',
      };
    }
  } else if (input.state !== 'cancel') {
    return { allowed: false, error: 'Only Cancelled E-waybill can be resent.' };
  }
  return {
    allowed: true,
    values: { name: null, state: 'pending', cancelReason: null, cancelRemarks: null },
  };
}

export type SetToChallanDecision =
  | { readonly allowed: true; readonly values: { readonly state: 'challan' } }
  | { readonly allowed: false; readonly error: string };

/**
 * `action_set_to_challan` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:125-133):
 * a challan can only be generated from the pending state.
 */
export function setToChallanDecision(state: string): SetToChallanDecision {
  if (state !== 'pending') {
    return { allowed: false, error: 'The challan can only be generated in the Pending state.' };
  }
  return { allowed: true, values: { state: 'challan' } };
}

export type PrintDecision =
  | { readonly kind: 'ewaybill' }
  | { readonly kind: 'challan'; readonly documentLabel: 'Challan' }
  | { readonly kind: 'error'; readonly error: string };

/**
 * `action_print` (l10n_in_ewaybill_stock/models/l10n_in_ewaybill.py:135-144): a
 * generated e-waybill prints through the base report; a challan prints the
 * "Challan" PDF; anything else is an error.
 */
export function printDecision(state: string): PrintDecision {
  if (state === 'generated') return { kind: 'ewaybill' };
  if (state !== 'challan') {
    return {
      kind: 'error',
      error: 'Please generate the E-Waybill or mark the document as a Challan to print it.',
    };
  }
  return { kind: 'challan', documentLabel: 'Challan' };
}
