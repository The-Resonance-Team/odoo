// Port of the split-bill screen arithmetic
// (odoo-old/addons/pos_restaurant/static/src/app/screens/split_bill_screen/split_bill_screen.js).
// The component, its trackers and the record creation stay with the caller.

/** Latest order name that starts with `name` plus one suffix character. */
export function latestOrderNameStartingWith(name: string, orderNames: readonly string[]): string {
  return (
    [...orderNames]
      .filter((orderName) => orderName.slice(0, -1) === name)
      .sort((a, b) => a.slice(-1).localeCompare(b.slice(-1)))
      .at(-1) || name
  );
}

/**
 * Name of the next split order: the original name plus B, then C…Z. Throws
 * past Z, since a table cannot be split in more than 26 parts.
 */
export function nextSplitOrderName(
  originalOrderName: string,
  orderNames: readonly string[],
): string {
  const latestOrderName = latestOrderNameStartingWith(originalOrderName, orderNames);
  if (latestOrderName === originalOrderName) {
    return `${originalOrderName}B`;
  }
  const lastChar = latestOrderName[latestOrderName.length - 1];
  if (lastChar === 'Z') {
    throw new Error('You cannot split the order into more than 26 parts!');
  }
  const nextChar = String.fromCharCode(lastChar.charCodeAt(0) + 1);
  return `${latestOrderName.slice(0, -1)}${nextChar}`;
}

/** Total selected quantity of the split. */
export function numberOfProducts(qtyTracker: Readonly<Record<string, number>>): number {
  return Object.values(qtyTracker).reduce((a, b) => a + b, 0);
}

/** Total price of the split. */
export function newOrderPrice(priceTracker: Readonly<Record<string, number>>): number {
  return Object.values(priceTracker).reduce((a, b) => a + b, 0);
}

/**
 * Quantity selected by a click on a line: groupable/combo lines move by
 * their share of the combo root, other lines toggle between all and none.
 */
export function nextLineSelection(input: {
  currentQty: number;
  maxQty: number;
  isPosGroupable: boolean;
  isPartOfCombo: boolean;
  comboParentId?: number | null;
  rootQty: number;
  lineQty: number;
}): number {
  const { currentQty, maxQty, isPosGroupable, isPartOfCombo, comboParentId, rootQty, lineQty } =
    input;
  if (!isPosGroupable && !isPartOfCombo) {
    return currentQty === maxQty ? 0 : maxQty;
  }
  const selectedQty = comboParentId && rootQty ? lineQty / rootQty : 1;
  return currentQty === maxQty ? 0 : Math.min(currentQty + selectedQty, maxQty);
}

/** Price of the selected quantity of a line. */
export function splitLinePrice(
  unitPriceIncluded: number,
  lineQty: number,
  selectedQty: number,
): number {
  return (unitPriceIncluded / lineQty) * selectedQty;
}

/** Course data created in the split order for an original course index. */
export function splitCourseData(courseIndex: number): { index: number; name: string } {
  return { index: courseIndex, name: `Course ${courseIndex}` };
}

export interface PrepLineQuantity {
  uuid: string;
  quantity: number;
  cancelled: number;
}

export interface PreparationAllocation {
  uuid: string;
  transferred: number;
}

export interface PreparationTransfer {
  allocations: PreparationAllocation[];
  /** Quantities left on the original preparation lines. */
  updated: Array<{ uuid: string; quantity: number }>;
  remaining: number;
}

/**
 * Move `toTransfer` prepared quantities to a new order: each preparation line
 * gives min(prepared, remaining), prepared being quantity - cancelled.
 */
export function allocatePreparationQuantities(
  prepLines: readonly PrepLineQuantity[],
  toTransfer: number,
): PreparationTransfer {
  const allocations: PreparationAllocation[] = [];
  const updated: Array<{ uuid: string; quantity: number }> = [];
  let remaining = toTransfer;

  for (const prepLine of prepLines) {
    const preparedQty = prepLine.quantity - prepLine.cancelled;
    const transferredQty = Math.min(preparedQty, remaining);
    if (transferredQty > 0) {
      allocations.push({ uuid: prepLine.uuid, transferred: transferredQty });
      remaining -= transferredQty;
    }
    updated.push({ uuid: prepLine.uuid, quantity: prepLine.quantity - transferredQty });
    if (remaining === 0) {
      break;
    }
  }

  return { allocations, updated, remaining };
}
