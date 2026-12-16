// Pure ports of the Odoo 20 sale_stock extensions of account.move and
// account.move.line. Source: odoo-old/addons/sale_stock/models/account_move.py
// (pinned 67611077d3ee). The writes, the invoice lot gather and formatLang
// stay in the caller.

import { computeCogsMoveIds } from '@odoo/addon-stock-account';

// ---------------------------------------------------------------------------
// AccountMove._compute_delivery_date (:98-108)
// ---------------------------------------------------------------------------

export interface AccountMoveDeliveryDateInput {
  readonly state: string;
  /** effective_date of every sale order of the move's lines, nulls included. */
  readonly saleOrderEffectiveDates: readonly (Date | null)[];
  /** fields.Datetime.context_timestamp for the user's timezone. */
  readonly toUserTimezone: (date: Date) => Date;
}

/**
 * _compute_delivery_date (account_move.py:98-108): only a draft move is
 * computed; the latest effective date of its sale orders becomes the delivery
 * date, in the user's timezone. Null when there is none or the move is not
 * draft.
 */
export function computeAccountMoveDeliveryDate(input: AccountMoveDeliveryDateInput): Date | null {
  if (input.state !== 'draft') return null;
  const times = input.saleOrderEffectiveDates
    .filter((date): date is Date => date !== null)
    .map((date) => date.getTime());
  if (times.length === 0) return null;
  return input.toUserTimezone(new Date(Math.max(...times)));
}

// ---------------------------------------------------------------------------
// AccountMove._get_protected_vals (:110-119)
// ---------------------------------------------------------------------------

/** Where the perma-protected delivery_date lands for the written records. */
export type ProtectedDeliveryDateTarget = 'records' | 'records-move-id' | null;

/**
 * _get_protected_vals (account_move.py:110-119): delivery_date is perma
 * protected on any account.move or account.move.line write. Returns which
 * records the protection tuple applies to.
 */
export function protectedDeliveryDateTarget(
  recordsModelName: string,
  moveModelName: string,
  lineModelName: string,
): ProtectedDeliveryDateTarget {
  if (recordsModelName === moveModelName) return 'records';
  if (recordsModelName === lineModelName) return 'records-move-id';
  return null;
}

// ---------------------------------------------------------------------------
// AccountMoveLine._compute_cogs_move_ids (:127-139)
// ---------------------------------------------------------------------------

export interface SaleCogsMove {
  readonly id: bigint;
  /** move.is_valued. */
  readonly isValued: boolean;
  /** Any move line is a consigned valued line. */
  readonly hasConsignedValuedLine: boolean;
  readonly locationUsage: string;
  readonly locationDestUsage: string;
}

/**
 * _compute_cogs_move_ids (account_move.py:127-139): the stock_account compute
 * clears the field; the moves of the line's sale lines (or of the COGS origin
 * line's sale lines) fill it when valued - or with a consigned valued line -
 * and touching a customer or transit location. Resolving which moves belong
 * to the line is the caller's; the base clear is ported from
 * @odoo/addon-stock-account.
 */
export function selectSaleCogsMoveIds(moves: readonly SaleCogsMove[]): readonly bigint[] {
  const ids = [...computeCogsMoveIds()];
  for (const move of moves) {
    const touchesCustomerOrTransit =
      move.locationUsage === 'customer' ||
      move.locationUsage === 'transit' ||
      move.locationDestUsage === 'customer' ||
      move.locationDestUsage === 'transit';
    if ((move.isValued || move.hasConsignedValuedLine) && touchesCustomerOrTransit) {
      ids.push(move.id);
    }
  }
  return ids;
}

// ---------------------------------------------------------------------------
// AccountMoveLine._sale_can_be_reinvoice (:141-143)
// ---------------------------------------------------------------------------

export interface ReinvoiceCandidateInput {
  readonly moveType: string;
  readonly displayType: string;
}

/**
 * _sale_can_be_reinvoice (account_move.py:141-143): a journal entry or a COGS
 * line is never reinvoiced. The super() result (sale's decision) is the
 * caller's and this is only the sale_stock restriction.
 */
export function isSaleReinvoiceCandidate(input: ReinvoiceCandidateInput): boolean {
  return input.moveType !== 'entry' && input.displayType !== 'cogs';
}
