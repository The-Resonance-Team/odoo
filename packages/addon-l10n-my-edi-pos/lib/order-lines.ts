// Pure PoS order-line splitting for consolidated MyInvois invoices.
// Source: odoo-old/addons/l10n_my_edi_pos/models/myinvois_document_pos.py
// Recordsets, browse and the ORM's `sorted`/`grouped` helpers are reduced to
// plain arrays; the grouping decisions are kept exactly.

/**
 * `POS_REFERENCE_RE` (myinvois_document_pos.py:7): a receipt reference is
 * "{device}-{config_id}-{number}". The device may contain dashes, so it is
 * matched greedily; the config id is not captured.
 */
export const POS_REFERENCE_RE = /^(?<device>.+)-\d+-(?<number>\d+)$/;

export interface PosReference {
  readonly device: string;
  readonly number: string;
}

/**
 * `POS_REFERENCE_RE.match(order.pos_reference or '')` (:196): a missing or
 * non-matching reference yields no match (null here).
 */
export function parsePosReference(reference: string | null | undefined): PosReference | null {
  const match = POS_REFERENCE_RE.exec(reference || '');
  if (!match?.groups) {
    return null;
  }
  return { device: match.groups.device, number: match.groups.number };
}

export interface PosOrderLineInput {
  readonly id: number;
  readonly configId: number;
  /** `sequence_number`: a gapless counter local to the config (:174-180). */
  readonly sequenceNumber: number;
  readonly posReference?: string | null;
  /**
   * One flag per order line: `Boolean(line.refunded_orderline_id)` (:203).
   * An order is a refund receipt when it has lines and all of them are
   * refunds; a mixed receipt counts as a sale.
   */
  readonly lineRefunded?: readonly boolean[];
}

/** `bool(order.lines) and all(line.refunded_orderline_id for line in order.lines)` (:203). */
function isRefundOrder(order: PosOrderLineInput): boolean {
  const flags = order.lineRefunded ?? [];
  return flags.length > 0 && flags.every(Boolean);
}

/**
 * `_split_pos_orders_in_lines` (myinvois_document_pos.py:170-232): separates
 * orders into the lines of a consolidated invoice.
 *
 * Orders are grouped per config. Two orders share a line only when they are
 * continuous on all three counters:
 * - `sequence_number` increments by one (the server-assigned, gapless counter);
 * - the receipt reference has the same device and the next number (a counter
 *   local to the device);
 * - both are refunds or both are not (a refund receipt never hides inside the
 *   total of the sale it follows).
 *
 * `orders` must be the recordset in the model's default order (reverse
 * chronological): Odoo sorts it in reverse before grouping (:176-179), which
 * yields the oldest order first. Each config's orders are then sorted by
 * `sequence_number`. The result keeps the configs' first-occurrence order and,
 * per config, one array of order ids per XML line.
 */
export function splitPosOrdersInLines(
  orders: readonly PosOrderLineInput[],
): Map<number, number[][]> {
  const grouped = new Map<number, PosOrderLineInput[]>();
  for (const order of [...orders].reverse()) {
    const group = grouped.get(order.configId);
    if (group) {
      group.push(order);
    } else {
      grouped.set(order.configId, [order]);
    }
  }

  const linesPerConfig = new Map<number, number[][]>();
  for (const [configId, configOrders] of grouped) {
    const configLineIds: number[][] = [];
    let previousOrder: PosOrderLineInput | undefined;
    let previousReference: PosReference | null = null;
    let previousIsRefund = false;
    for (const order of [...configOrders].sort((a, b) => a.sequenceNumber - b.sequenceNumber)) {
      const reference = parsePosReference(order.posReference);
      const isRefund = isRefundOrder(order);
      const isContinuous =
        previousOrder !== undefined &&
        isRefund === previousIsRefund &&
        order.sequenceNumber === previousOrder.sequenceNumber + 1 &&
        reference !== null &&
        previousReference !== null &&
        reference.device === previousReference.device &&
        Number(reference.number) === Number(previousReference.number) + 1;
      if (isContinuous) {
        configLineIds[configLineIds.length - 1].push(order.id);
      } else {
        configLineIds.push([order.id]);
      }
      previousOrder = order;
      previousReference = reference;
      previousIsRefund = isRefund;
    }
    linesPerConfig.set(configId, configLineIds);
  }

  return linesPerConfig;
}

/**
 * `_split_consolidated_invoice_record_in_lines` (myinvois_document_pos.py:159-168):
 * for a document linked to PoS orders, the PoS lines of its first config;
 * otherwise the base split is kept. Odoo creates one document per config, so
 * `next(iter(...))` always sees a single config.
 */
export function posConsolidatedInvoiceLines(input: {
  readonly isConsolidated: boolean;
  readonly orders: readonly PosOrderLineInput[];
  readonly baseLines: readonly (readonly number[])[];
}): number[][] {
  if (!input.isConsolidated || input.orders.length === 0) {
    return input.baseLines.map((line) => [...line]);
  }
  const linesPerConfig = splitPosOrdersInLines(input.orders);
  const first = linesPerConfig.values().next();
  return first.done ? [] : first.value;
}
