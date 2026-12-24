// Pure parts of the `editLots` store flow and refund lot planning: used
// quantities, availability, automatic lot selection, expiry checks and the
// refund option lists. Dialogs, RPC and date parsing stay with the caller.

export interface UsedLotsQuantity {
  total: number;
  currentOrderCount: number;
}

/** `editLots`: quantities of lot names already used by draft orders. */
export function computeUsedLotsQuantities(
  lots: readonly { lotName: string; lineQty: number; orderId: number }[],
  currentOrderId: number,
): Record<string, UsedLotsQuantity> {
  const quantities: Record<string, UsedLotsQuantity> = {};
  for (const lot of lots) {
    quantities[lot.lotName] ??= { total: 0, currentOrderCount: 0 };
    quantities[lot.lotName].total += lot.lineQty;
    if (lot.orderId === currentOrderId) {
      quantities[lot.lotName].currentOrderCount += lot.lineQty;
    }
  }
  return quantities;
}

/** `editLots`: keep lots whose available quantity exceeds the used one. */
export function filterExistingLots<T extends { name: string; productQty: number }>(
  existingLots: readonly T[],
  usedLotsQty: Readonly<Record<string, UsedLotsQuantity>>,
): T[] {
  return existingLots.filter((lot) => lot.productQty > (usedLotsQty[lot.name]?.total ?? 0));
}

/** `editLots`: a lot is unavailable when other orders already consumed it. */
export function isLotNameUsed(input: {
  existingLots: readonly { name: string; productQty: number }[];
  usedLotsQty: Readonly<Record<string, UsedLotsQuantity>>;
  itemValue: string;
}): boolean {
  const totalQty = input.existingLots.find((lot) => lot.name === input.itemValue)?.productQty ?? 0;
  const used = input.usedLotsQty[input.itemValue];
  const usedQty = used ? used.total - used.currentOrderCount : 0;
  return usedQty ? usedQty >= totalQty : false;
}

export interface AutomaticLotSelection {
  kind: 'single' | 'fifo' | 'lifo';
  lotName: string;
  expirationDate: string | null;
}

/**
 * `editLots`: with no lot rows yet, a single existing lot is taken, and
 * FIFO/LIFO removal strategies pick the first/last lot.
 */
export function planAutomaticLotSelection(input: {
  packLotLinesToEdit: readonly unknown[];
  existingLots: readonly { name: string; expirationDate?: string | null }[];
  removalStrategy: string | null;
}): AutomaticLotSelection | null {
  if (input.packLotLinesToEdit.length) {
    return null;
  }
  if (input.existingLots.length === 1) {
    const lot = input.existingLots[0];
    return { kind: 'single', lotName: lot.name, expirationDate: lot.expirationDate ?? null };
  }
  if (input.removalStrategy && input.existingLots.length > 1) {
    if (input.removalStrategy === 'fifo') {
      const lot = input.existingLots[0];
      return { kind: 'fifo', lotName: lot.name, expirationDate: lot.expirationDate ?? null };
    }
    if (input.removalStrategy === 'lifo') {
      const lot = input.existingLots.at(-1);
      if (lot) {
        return { kind: 'lifo', lotName: lot.name, expirationDate: lot.expirationDate ?? null };
      }
    }
  }
  return null;
}

/** `showNotificationIfLotExpired`: a parsed, past expiration timestamp warns. */
export function isLotExpired(input: {
  expirationTimestamp: number | null;
  nowTimestamp: number;
}): boolean {
  return input.expirationTimestamp !== null && input.expirationTimestamp <= input.nowTimestamp;
}

/** The lot names to warn about, keeping only entries with a valid past date. */
export function planLotExpiryNotifications(
  items: readonly { text: string; expirationTimestamp: number | null }[],
  nowTimestamp: number,
): string[] {
  return items
    .filter((item) => isLotExpired({ expirationTimestamp: item.expirationTimestamp, nowTimestamp }))
    .map((item) => item.text);
}

/** `editLotsRefund`: refundable lots of the original line, never the already refunded ones. */
export function planEditLotsRefundOptions(input: {
  packLots: readonly { id: number; lotName: string }[];
  refundOrderlines: readonly { state: string; packLotNames: readonly string[] }[];
  refundedLineQty: number;
}): Array<{ id: number; name: string; productQty: number }> {
  const alreadyRefundedLots = input.refundOrderlines
    .filter((item) => item.state !== 'cancel' && item.state !== 'draft')
    .flatMap((item) => item.packLotNames);
  return input.packLots
    .map((lot) => ({ id: lot.id, name: lot.lotName, productQty: input.refundedLineQty }))
    .filter((lot) => !alreadyRefundedLots.includes(lot.name));
}

/** `ticket_screen.getRefundLinesDetails`: only as many lots as the refund qty. */
export function planRefundLinesDetails(input: {
  refundLinePackLotNames: readonly string[];
  refundOrderlines: readonly { state: string; packLotNames: readonly string[] }[];
  qty: number;
}): Array<{ lotName: string }> {
  const alreadyRefundedLots = input.refundOrderlines
    .filter((item) => item.state !== 'cancel' && item.state !== 'draft')
    .flatMap((item) => item.packLotNames);
  return input.refundLinePackLotNames
    .filter((lotName) => !alreadyRefundedLots.includes(lotName))
    .slice(0, input.qty)
    .map((lotName) => ({ lotName }));
}

/** `DatePickerPopup.onDateChange`: a past date is refused and reset to today. */
export function normalizeDatePickerShippingDate(input: {
  selectedDate: number | null;
  today: number;
}): { date: number | null; error: 'past-date' | null } {
  if (input.selectedDate !== null && input.selectedDate < input.today) {
    return { date: input.today, error: 'past-date' };
  }
  return { date: input.selectedDate, error: null };
}
