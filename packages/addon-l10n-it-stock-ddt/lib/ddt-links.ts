// Pure port of the FIFO link between `account.move` invoice lines and
// `stock.picking` deliveries.
// Source: odoo-old/addons/l10n_it_stock_ddt/models/account_invoice.py
// (Odoo 20 @ 67611077d3ee). Recordsets and the computed Many2many field stay
// in the caller: this function decides which picking covers which invoice line.

import { compareProductUnit, computeQuantity, type UnitOfMeasure } from '@odoo/addon-uom';

/** display_type values that are not product lines. */
const NON_PRODUCT_DISPLAY_TYPES: ReadonlySet<string> = new Set([
  'line_section',
  'line_subsection',
  'line_note',
]);

/** One `account.move.line` of the computed invoice (`invoice_line_ids`). */
export interface DdtInvoiceLineRef {
  readonly id: number;
  /** `display_type`; null or absent on a product line. */
  readonly displayType?: string | null;
  /** `sale_line_ids.ids`. */
  readonly saleLineIds: readonly number[];
}

/** One `sale.order.line` related to an invoice line or a stock move. */
export interface DdtSaleLineRef {
  readonly id: number;
  /** `move_ids.ids`. */
  readonly moveIds: readonly number[];
  /** `invoice_lines.ids`. */
  readonly invoiceLineIds: readonly number[];
}

/** One `stock.move` of a sale line. */
export interface DdtMoveRef {
  readonly id: number;
  /** `picking_id.id`. */
  readonly pickingId: number;
  /** `state`. */
  readonly state: string;
  /** `location_dest_id.usage`. */
  readonly locationDestUsage: string;
  /** `picking_type_id.code`. */
  readonly pickingTypeCode: string;
  /** `date`, an ISO datetime string so string order is date order. */
  readonly date: string;
  /** `product_qty`, expressed in `uom`. */
  readonly productQty: number;
  /** `uom_id`. */
  readonly uom: UnitOfMeasure;
  /** `sale_line_id.id`. */
  readonly saleLineId: number | null;
}

/**
 * One invoice line reached through `move.sale_line_id.invoice_lines` across
 * all posted customer invoices. The id shares the `account.move.line` id space
 * with `DdtInvoiceLineRef` because Odoo compares the records themselves.
 */
export interface DdtRelatedInvoiceLineRef {
  readonly id: number;
  /** `move_id.id`. */
  readonly moveId: number;
  /** `move_id.state`. */
  readonly moveState: string;
  /** `move_id.move_type`. */
  readonly moveType: string;
  /** `move_id.invoice_date` (YYYY-MM-DD), the FIFO sort key. */
  readonly invoiceDate: string | null;
  /** `quantity`, expressed in `uom`. */
  readonly quantity: number;
  /** `product_uom_id`. */
  readonly uom: UnitOfMeasure;
  /** `product_id.uom_id`. */
  readonly productUom: UnitOfMeasure;
}

/** Everything `_get_ddt_values` reads, as plain values. */
export interface DdtValuesInput {
  /** `self.move_type`. */
  readonly moveType: string;
  /** `self.state`. */
  readonly state: string;
  /** `self.invoice_line_ids`, in recordset order. */
  readonly invoiceLines: readonly DdtInvoiceLineRef[];
  readonly saleLines: readonly DdtSaleLineRef[];
  readonly moves: readonly DdtMoveRef[];
  /**
   * The `sale_line_id.invoice_lines` pool in Odoo recordset order
   * (account.move.line `_order`); the FIFO sort is stable on equal keys.
   */
  readonly relatedInvoiceLines: readonly DdtRelatedInvoiceLineRef[];
  /** `decimal.precision` digits for 'Product Unit'. */
  readonly productUnitDigits: number;
}

/** picking id -> invoice line numbers (1-based product line count). */
export type DdtValues = Map<number, number[]>;

function requireIn<T>(pool: ReadonlyMap<number, T>, id: number, model: string): T {
  const record = pool.get(id);
  if (record === undefined) {
    throw new Error(`${model} ${id} is not supplied`);
  }
  return record;
}

/** Odoo recordset `mapped`/union: unique by id, first occurrence wins. */
function uniqueById<T extends { readonly id: number }>(records: Iterable<T>): T[] {
  const seen = new Set<number>();
  const unique: T[] = [];
  for (const record of records) {
    if (!seen.has(record.id)) {
      seen.add(record.id);
      unique.push(record);
    }
  }
  return unique;
}

function appendLineNumber(pickings: DdtValues, pickingId: number, lineNumber: number): void {
  const lines = pickings.get(pickingId);
  if (lines === undefined) {
    pickings.set(pickingId, [lineNumber]);
  } else if (!lines.includes(lineNumber)) {
    lines.push(lineNumber);
  }
}

/**
 * `_get_ddt_values` (account_invoice.py:36-81): map each done outgoing move of
 * an invoice line's sale lines to the picking covering it, FIFO across the
 * posted customer invoice lines so an invoice only claims what it covers.
 * Only posted customer invoices are considered; returns an empty map
 * otherwise.
 */
export function getDdtValues(input: DdtValuesInput): DdtValues {
  if (input.moveType !== 'out_invoice' || input.state !== 'posted') {
    return new Map();
  }
  const saleLineById = new Map(input.saleLines.map((line) => [line.id, line]));
  const moveById = new Map(input.moves.map((move) => [move.id, move]));
  const relatedLineById = new Map(input.relatedInvoiceLines.map((line) => [line.id, line]));

  const invoiceLinePickings: DdtValues = new Map();
  let lineCount = 0;
  for (const line of input.invoiceLines) {
    if (NON_PRODUCT_DISPLAY_TYPES.has(line.displayType ?? '')) {
      continue;
    }
    lineCount += 1;
    const doneMovesRelated = uniqueById(
      line.saleLineIds
        .flatMap((saleLineId) => requireIn(saleLineById, saleLineId, 'sale.order.line').moveIds)
        .map((moveId) => requireIn(moveById, moveId, 'stock.move')),
    ).filter(
      (move) =>
        move.state === 'done' &&
        move.locationDestUsage === 'customer' &&
        move.pickingTypeCode === 'outgoing',
    );
    if (doneMovesRelated.length <= 1) {
      const move = doneMovesRelated[0];
      if (move !== undefined) {
        appendLineNumber(invoiceLinePickings, move.pickingId, lineCount);
      }
      continue;
    }

    const totalInvoices = uniqueById(
      doneMovesRelated.flatMap((move) =>
        move.saleLineId === null
          ? []
          : requireIn(saleLineById, move.saleLineId, 'sale.order.line').invoiceLineIds.map((id) =>
              requireIn(relatedLineById, id, 'account.move.line'),
            ),
      ),
    )
      .filter((related) => related.moveState === 'posted' && related.moveType === 'out_invoice')
      .sort(
        (left, right) =>
          (left.invoiceDate ?? '').localeCompare(right.invoiceDate ?? '') ||
          left.moveId - right.moveId,
      );
    const totalInvs = totalInvoices.map((related) => ({
      qty: computeQuantity(related.uom, related.quantity, related.productUom, {
        digits: input.productUnitDigits,
      }),
      line: related,
    }));
    if (totalInvs.length === 0) {
      // Odoo would raise IndexError on total_invs.pop(0).
      throw new Error('no posted customer invoice line covers the related deliveries');
    }
    let current = totalInvs.shift()!;
    let invQty = current.qty;
    let invLine = current.line;

    const sortedMoves = [...doneMovesRelated].sort(
      (left, right) => left.date.localeCompare(right.date) || left.id - right.id,
    );
    for (const move of sortedMoves) {
      let moveQty = move.productQty;
      while (
        compareProductUnit(moveQty, 0, input.productUnitDigits) > 0 &&
        compareProductUnit(invQty, 0, input.productUnitDigits) > 0
      ) {
        const invoiceLine = invLine;
        if (compareProductUnit(invQty, moveQty, input.productUnitDigits) > 0) {
          invQty -= moveQty;
          moveQty = 0;
        }
        if (compareProductUnit(invQty, moveQty, input.productUnitDigits) <= 0) {
          moveQty -= invQty;
          invQty = 0;
          if (totalInvs.length > 0) {
            current = totalInvs.shift()!;
            invQty = current.qty;
            invLine = current.line;
          } else {
            moveQty = 0;
          }
        }
        if (invoiceLine.id === line.id) {
          appendLineNumber(invoiceLinePickings, move.pickingId, lineCount);
        }
      }
    }
  }
  return invoiceLinePickings;
}
