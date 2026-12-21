// Pure ports of the pos_sale extensions on account.move and
// account.move.line (odoo-old/addons/pos_sale/models/account_move.py:4-34 and
// account_move_line.py:5-52, pinned 67611077d3ee). The ORM relations and
// writes are resolved by the caller.

import { floatCompare } from '@odoo/addon-uom';

import { unique } from './types';

import type { Id, MaybeId } from './types';

/**
 * `reflect_cancelled_sol` name transition (account_move.py:7-16): cancelling
 * adds ` (Cancelled)` when the marker is absent; posting removes every
 * ` (Cancelled)`. Odoo tests the marker without its leading space but strips
 * it with the space.
 */
export function reflectCancelledSaleLineName(name: string, isCancelled: boolean): string {
  if (isCancelled && !name.includes('(Cancelled)')) return `${name} (Cancelled)`;
  if (!isCancelled && name.includes('(Cancelled)')) return name.replaceAll(' (Cancelled)', '');
  return name;
}

export interface CancelledSaleLinePosLine {
  readonly saleOrderLineId: MaybeId;
  readonly saleOrderLineName: string | null;
}

/**
 * `reflect_cancelled_sol` (account_move.py:7-16) as a write plan: with the POS
 * user group, every POS line's sale order line is renamed; the map applies the
 * writes in order like the ORM cache, so an unchanged name is not written.
 */
export function planReflectCancelledSaleLineNames(input: {
  readonly isCancelled: boolean;
  readonly hasPosUserGroup: boolean;
  readonly posLines: readonly CancelledSaleLinePosLine[];
}): Array<{ readonly saleOrderLineId: Id; readonly name: string }> {
  if (!input.hasPosUserGroup) return [];
  const names = new Map<Id, string>();
  for (const line of input.posLines) {
    if (
      line.saleOrderLineId != null &&
      line.saleOrderLineName != null &&
      !names.has(line.saleOrderLineId)
    ) {
      names.set(line.saleOrderLineId, line.saleOrderLineName);
    }
  }
  const plan: Array<{ saleOrderLineId: Id; name: string }> = [];
  const written = new Set<Id>();
  for (const line of input.posLines) {
    const id = line.saleOrderLineId;
    if (id == null) continue;
    const current = names.get(id);
    if (current === undefined) continue;
    const name = reflectCancelledSaleLineName(current, input.isCancelled);
    if (name === current) continue;
    names.set(id, name);
    if (!written.has(id)) {
      written.add(id);
      plan.push({ saleOrderLineId: id, name });
    }
  }
  return plan;
}

/**
 * `_is_downpayment` (account_move.py:28-34): when the move has sale line ids
 * the sale super decides; otherwise every rounded base line must carry
 * `down_payment` as one comma-separated computation key token. An empty base
 * line list is false, like `base_lines and all(...)`.
 */
export function isDownpaymentMove(input: {
  readonly hasSaleLineIds: boolean;
  readonly superIsDownpayment: boolean;
  readonly baseLineComputationKeys: readonly (string | null | undefined)[];
}): boolean {
  if (input.hasSaleLineIds) return input.superIsDownpayment;
  const keys = input.baseLineComputationKeys;
  return keys.length > 0 && keys.every((key) => (key ?? '').split(',').includes('down_payment'));
}

/** A candidate invoice line for the down payment matching. */
export interface DownpaymentInvoiceLine {
  readonly id: Id;
  readonly credit: number;
  readonly taxIds: readonly Id[];
}

export interface DownpaymentSaleLine {
  readonly id: Id;
  readonly isDownpayment: boolean;
  readonly posOrderLineIds: readonly Id[];
}

export interface DownpaymentSaleOrder {
  readonly id: Id;
  readonly posOrderLineIds: readonly Id[];
}

export interface DownpaymentPosLine {
  readonly id: Id;
  readonly saleOrderOriginId?: MaybeId;
  /** `order_id.account_move`; null without an invoice. */
  readonly orderAccountMoveId?: MaybeId;
}

export interface DownpaymentMove {
  readonly id: Id;
  readonly isDownpayment: boolean;
  readonly invoiceLineIds: readonly Id[];
  /** `pos_order_ids.lines` ids. */
  readonly posOrderLineIds: readonly Id[];
}

/** The resolved records `_get_downpayment_lines` walks (account_move_line.py:8-52). */
export interface DownpaymentWorld {
  readonly hasPosLineAccess: boolean;
  readonly invoiceLines: readonly DownpaymentInvoiceLine[];
  readonly saleLines: readonly DownpaymentSaleLine[];
  readonly saleOrders: readonly DownpaymentSaleOrder[];
  readonly posLines: readonly DownpaymentPosLine[];
  readonly moves: readonly DownpaymentMove[];
  /** `record.move_id.invoice_line_ids` ids, for the multiple-match pairing. */
  readonly moveInvoiceLineIds: ReadonlyMap<Id, readonly Id[]>;
  /** `super()._get_downpayment_lines()` ids. */
  readonly superLineIds?: readonly Id[];
}

export interface DownpaymentCheckRecord {
  readonly id: Id;
  readonly debit: number;
  readonly taxIds: readonly Id[];
  /** `record.currency_id.rounding`. */
  readonly rounding: number;
  readonly saleLineIds: readonly Id[];
  readonly moveId: Id;
}

function sameTaxIds(left: readonly Id[], right: readonly Id[]): boolean {
  if (left.length !== right.length) return false;
  const rightSet = new Set(right);
  return left.every((id) => rightSet.has(id));
}

function idSortKey(id: Id): number {
  const value = typeof id === 'number' ? id : Number(id);
  return Number.isNaN(value) ? Number.MAX_SAFE_INTEGER : value;
}

/**
 * `_get_downpayment_lines` (account_move_line.py:8-52): the down payment
 * invoice lines related to each move line, unioned with the super result.
 * With sale line ids, the down payment moves of those sale lines' POS lines are
 * matched by equal credit/debit (currency rounding) and tax ids. Otherwise the
 * POS lines of the move's POS orders give sale orders whose down payment moves
 * are matched the same way; several matches are paired by sorted id with the
 * move's own invoice lines. Without read access to pos.order.line only the
 * super result is returned. `DownpaymentMove.isDownpayment` is the resolved
 * `_is_downpayment()` of the move.
 */
export function getDownpaymentLines(
  records: readonly DownpaymentCheckRecord[],
  world: DownpaymentWorld,
): Id[] {
  const superIds = world.superLineIds ?? [];
  if (!world.hasPosLineAccess) return [...superIds];

  const invoiceLineById = new Map(world.invoiceLines.map((line) => [line.id, line]));
  const saleLineById = new Map(world.saleLines.map((line) => [line.id, line]));
  const saleOrderById = new Map(world.saleOrders.map((order) => [order.id, order]));
  const posLineById = new Map(world.posLines.map((line) => [line.id, line]));
  const moveById = new Map(world.moves.map((move) => [move.id, move]));

  const matched: Id[] = [];
  const matchedSet = new Set<Id>();
  const addLines = (lines: readonly DownpaymentInvoiceLine[]): void => {
    for (const line of lines) {
      if (matchedSet.has(line.id)) continue;
      matchedSet.add(line.id);
      matched.push(line.id);
    }
  };
  const invoiceLinesOfMove = (moveId: MaybeId): DownpaymentInvoiceLine[] => {
    if (moveId == null) return [];
    const move = moveById.get(moveId);
    if (!move) return [];
    return move.invoiceLineIds
      .map((id) => invoiceLineById.get(id))
      .filter((line): line is DownpaymentInvoiceLine => line !== undefined);
  };
  const matches = (line: DownpaymentInvoiceLine, record: DownpaymentCheckRecord): boolean =>
    floatCompare(line.credit, record.debit, {
      precisionRounding: record.rounding,
    }) === 0 && sameTaxIds(line.taxIds, record.taxIds);

  for (const record of records) {
    if (record.saleLineIds.length > 0) {
      const relatedPosLineIds = record.saleLineIds
        .map((id) => saleLineById.get(id))
        .filter((line): line is DownpaymentSaleLine => line !== undefined && line.isDownpayment)
        .flatMap((line) => line.posOrderLineIds);
      const moveIds = unique(
        relatedPosLineIds
          .map((id) => posLineById.get(id)?.orderAccountMoveId)
          .filter((id): id is Id => id != null),
      );
      addLines(moveIds.flatMap(invoiceLinesOfMove).filter((line) => matches(line, record)));
      continue;
    }

    const relatedPosLines = (moveById.get(record.moveId)?.posOrderLineIds ?? [])
      .map((id) => posLineById.get(id))
      .filter((line): line is DownpaymentPosLine => line !== undefined);
    if (relatedPosLines.length === 0) continue;

    const saleOrderIds = unique(
      relatedPosLines.map((line) => line.saleOrderOriginId).filter((id): id is Id => id != null),
    );
    const candidateMoves = unique(
      saleOrderIds
        .flatMap((id) => saleOrderById.get(id)?.posOrderLineIds ?? [])
        .map((id) => posLineById.get(id)?.orderAccountMoveId)
        .filter((id): id is Id => id != null)
        .map((id) => moveById.get(id))
        .filter((move): move is DownpaymentMove => move !== undefined && move.isDownpayment)
        .map((move) => move.id),
    ).map((id) => moveById.get(id)!);
    const applicable = candidateMoves
      .flatMap((move) => invoiceLinesOfMove(move.id))
      .filter((line) => matches(line, record));

    if (applicable.length > 1) {
      const moveLines = [...(world.moveInvoiceLineIds.get(record.moveId) ?? [])].sort(
        (left, right) => idSortKey(left) - idSortKey(right),
      );
      const sortedApplicable = [...applicable].sort(
        (left, right) => idSortKey(left.id) - idSortKey(right.id),
      );
      const index = moveLines.indexOf(record.id);
      const paired = index === -1 ? undefined : sortedApplicable[index];
      if (paired) addLines([paired]);
    } else {
      addLines(applicable);
    }
  }

  // downpayment_lines | super()
  return [...matched, ...superIds.filter((id) => !matchedSet.has(id))];
}
