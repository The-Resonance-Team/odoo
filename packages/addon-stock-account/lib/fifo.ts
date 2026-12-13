// Pure ports of the Odoo 20 FIFO valuation stack.
// Source: odoo-old/addons/stock_account/models/product.py (pinned 20.0).
//   _run_fifo      :516-630
//   _get_fifo_value :632-669

/** One FIFO layer: a quantity and the value attached to it. */
export interface FifoCandidate {
  readonly quantity: number;
  readonly value: number;
  /** The out move that created a negative (oversold) layer, for re-costing. */
  readonly outMoveId?: bigint;
}

export interface FifoStackValueInput {
  /** Quantity to value. */
  readonly quantity: number;
  /** The on-hand stack, oldest layer first. */
  readonly stack: readonly FifoCandidate[];
  /** product.standard_price, the fallback when the stack is exhausted. */
  readonly standardPrice: number;
  /** _get_fifo_stack's remaining quantity on the oldest layer. */
  readonly quantityOnFirstMove?: number;
}

/**
 * _get_fifo_value (product.py:632-669): consume the stack oldest first and
 * extrapolate with the last known unit price (or the standard price) when the
 * requested quantity exceeds the stack.
 */
export function computeFifoValue(input: FifoStackValueInput): number {
  if (input.quantity <= 0) return input.quantity * input.standardPrice;

  const stack = [...input.stack];
  let remaining = input.quantity;
  let quantityOnFirstMove = input.quantityOnFirstMove ?? 0;
  let cost = 0;
  let last: FifoCandidate | undefined;

  while (remaining > 0 && stack.length > 0) {
    const move = stack.shift();
    if (!move) break;
    last = move;
    let inQuantity: number;
    let inValue: number;
    if (quantityOnFirstMove) {
      inQuantity = quantityOnFirstMove;
      inValue = move.quantity ? (move.value * quantityOnFirstMove) / move.quantity : 0;
      quantityOnFirstMove = 0;
    } else {
      inQuantity = move.quantity;
      inValue = move.value;
    }
    if (inQuantity > remaining) {
      inValue = inQuantity ? (inValue * remaining) / inQuantity : 0;
      inQuantity = remaining;
    }
    cost += inValue;
    remaining -= inQuantity;
  }

  if (remaining > 0) {
    cost +=
      last && last.quantity
        ? remaining * (last.value / last.quantity)
        : remaining * input.standardPrice;
  }
  return cost;
}

export interface FifoConsumption {
  readonly stack: FifoCandidate[];
  readonly consumedValue: number;
  /** Quantity that could not be covered by the stack (became negative layers). */
  readonly shortageQuantity: number;
}

/**
 * The outgoing branch of _run_fifo (product.py:580-605): consume positive
 * layers, then push the shortage as negative layers priced at `unitPrice`.
 */
export function consumeFifoLayers(
  stack: readonly FifoCandidate[],
  quantity: number,
  unitPrice: number,
  outMoveId?: bigint,
): FifoConsumption {
  const next = stack.map((candidate) => ({ ...candidate }));
  let outQuantity = quantity;
  let outValue = 0;

  while (outQuantity > 0 && next.length > 0 && next[0].quantity > 0) {
    const candidate = next[0];
    if (candidate.quantity > outQuantity) {
      const consumedValue = (candidate.value * outQuantity) / candidate.quantity;
      next[0] = {
        quantity: candidate.quantity - outQuantity,
        value: candidate.value - consumedValue,
        outMoveId: candidate.outMoveId,
      };
      outValue += consumedValue;
      outQuantity = 0;
    } else {
      outValue += candidate.value;
      outQuantity -= candidate.quantity;
      next.shift();
    }
  }

  if (outQuantity > 0) {
    outValue += outQuantity * unitPrice;
    next.push({ quantity: -outQuantity, value: -outQuantity * unitPrice, outMoveId });
  }

  return { stack: next, consumedValue: outValue, shortageQuantity: outQuantity };
}

export interface FifoShortageFill {
  readonly stack: FifoCandidate[];
  /** Re-costing applied to the out moves that created the filled layers. */
  readonly adjustments: readonly { readonly outMoveId: bigint; readonly delta: number }[];
}

/**
 * The incoming branch of _run_fifo (product.py:566-579): an incoming move
 * first fills negative (oversold) layers, re-costing their out moves, then
 * pushes its remainder as a positive layer.
 */
export function fillFifoShortage(input: {
  readonly stack: readonly FifoCandidate[];
  readonly incomingQuantity: number;
  readonly unitPrice: number;
}): FifoShortageFill {
  const stack = input.stack.map((candidate) => ({ ...candidate }));
  const adjustments: { outMoveId: bigint; delta: number }[] = [];
  let incoming = input.incomingQuantity;

  while (incoming > 0 && stack.length > 0 && stack[0].quantity < 0) {
    const shortage = stack[0];
    const shortageQuantity = -shortage.quantity;
    const filled = Math.min(shortageQuantity, incoming);
    if (shortage.outMoveId !== undefined) {
      const oldUnitPrice = shortage.value / shortage.quantity;
      adjustments.push({
        outMoveId: shortage.outMoveId,
        delta: filled * (oldUnitPrice - input.unitPrice),
      });
    }
    incoming -= filled;
    const remaining = shortage.quantity + filled;
    if (remaining < 0) {
      stack[0] = {
        quantity: remaining,
        value: remaining * input.unitPrice,
        outMoveId: shortage.outMoveId,
      };
    } else {
      stack.shift();
    }
  }

  if (incoming > 0) {
    stack.push({ quantity: incoming, value: incoming * input.unitPrice });
  }
  return { stack, adjustments };
}
