// Pure JS-model order/line change tracking and order-history helpers.
// Sources: odoo-old/addons/pos_self_order/static/src/app/models/pos_order.js:14-81;
// pos_order_line.js:6-55; self_order_service.js:538-549;
// pages/order_history_page/order_history_page.js:14-44.
// Model records, IndexedDB and DOM stay with the caller.

export interface LineChangeSnapshot {
  readonly qty: number;
  readonly customer_note: string | false | null | undefined;
  readonly attribute_value_ids: string;
  readonly custom_attribute_value_ids: string;
}

export interface LineChangeDiff {
  readonly qty: number | false;
  readonly customer_note: string | false | null | undefined;
  readonly attribute_value_ids: string | false;
  readonly custom_attribute_value_ids: string | false;
}

export interface OrderLineState {
  readonly uuid: string;
  qty: number;
  readonly customer_note?: string | false | null;
  readonly attribute_value_ids?: readonly { readonly id: number }[];
  readonly custom_attribute_value_ids?: readonly { readonly id: number }[];
  readonly isTipLine: boolean;
  readonly isSynced?: boolean;
}

function idsJson(values: readonly { readonly id: number }[] | undefined): string {
  return JSON.stringify((values ?? []).map((value) => value.id).sort());
}

/** `PosOrderline.getPendingQtyDelta` with the synced baseline change. */
export function getPendingQtyDelta(
  qty: number,
  change: { readonly qty?: number } | undefined,
): number {
  return change?.qty !== undefined ? qty - change.qty : 0;
}

/** `PosOrderline.getPendingQtyDelta` reading lineChanges by uuid. */
export function getPendingQtyDeltaForLine(
  line: OrderLineState,
  lineChanges: Readonly<Record<string, { readonly qty?: number }>>,
): number {
  return getPendingQtyDelta(line.qty, lineChanges[line.uuid]);
}

/** `PosOrderline.changes` (pos_order_line.js:6-31). */
export function computeLineChanges(
  line: OrderLineState,
  change: LineChangeSnapshot | undefined,
): LineChangeSnapshot | LineChangeDiff {
  const attributeJson = idsJson(line.attribute_value_ids);
  const customJson = idsJson(line.custom_attribute_value_ids);
  if (!change) {
    return {
      qty: line.qty,
      customer_note: line.customer_note,
      attribute_value_ids: attributeJson,
      custom_attribute_value_ids: customJson,
    };
  }
  return {
    qty: getPendingQtyDelta(line.qty, change) || false,
    customer_note: line.customer_note !== change.customer_note ? change.customer_note : false,
    attribute_value_ids:
      attributeJson !== change.attribute_value_ids ? change.attribute_value_ids : false,
    custom_attribute_value_ids:
      customJson !== change.custom_attribute_value_ids ? change.custom_attribute_value_ids : false,
  };
}

/** `PosOrder.unsentLines` (pos_order.js:15-22). */
export function getUnsentLines(
  lines: readonly OrderLineState[],
  lineChanges: Readonly<Record<string, { readonly qty?: number }>>,
): OrderLineState[] {
  return lines.filter(
    (line) =>
      !line.isTipLine && (!(line.uuid in lineChanges) || lineChanges[line.uuid]!.qty !== line.qty),
  );
}

/** `PosOrder.changes` (pos_order.js:23-37). */
export function computeOrderChanges(
  lines: readonly OrderLineState[],
  lineChanges: Readonly<Record<string, LineChangeSnapshot>>,
): Record<string, LineChangeDiff> {
  const changes: Record<string, LineChangeDiff> = {};
  for (const line of lines) {
    if (line.isTipLine) continue;
    const diff = computeLineChanges(line, lineChanges[line.uuid]) as LineChangeDiff;
    if (
      diff.qty ||
      diff.customer_note ||
      diff.attribute_value_ids ||
      diff.custom_attribute_value_ids
    ) {
      changes[line.uuid] = diff;
    }
  }
  return changes;
}

/** `PosOrder.recomputeChanges` (pos_order.js:38-61), returning the new map. */
export function recomputeLineChanges(
  lines: readonly OrderLineState[],
  previousChanges: Readonly<Record<string, LineChangeSnapshot>>,
): Record<string, LineChangeSnapshot> {
  const result: Record<string, LineChangeSnapshot> = { ...previousChanges };
  for (const line of lines) {
    if (!line.isSynced) continue;
    result[line.uuid] = {
      qty: line.qty,
      customer_note: line.customer_note,
      attribute_value_ids: idsJson(line.attribute_value_ids),
      custom_attribute_value_ids: idsJson(line.custom_attribute_value_ids),
    };
  }
  const uuids = new Set(lines.map((line) => line.uuid));
  for (const uuid of Object.keys(result)) {
    if (!uuids.has(uuid)) delete result[uuid];
  }
  return result;
}

/** `PosOrder.isTakeaway` (pos_order.js:38-40). */
export function isTakeawayOrder(input: {
  readonly presetServiceAt?: string | null;
  readonly usePresets: boolean;
}): boolean {
  return input.presetServiceAt !== 'table' && input.usePresets;
}

/** `PosOrder.serializeForORM` overrides (pos_order.js:62-71). */
export function applyOrderSerializeOverrides(
  data: Readonly<Record<string, unknown>>,
  order: {
    readonly mobile?: string | false | null;
    readonly email?: string | false | null;
    readonly rawPartnerId?: unknown;
  },
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...data };
  if (order.mobile && !result.mobile) result.mobile = order.mobile;
  if (order.email && !result.email) result.email = order.email;
  result.partner_id = order.rawPartnerId || false;
  return result;
}

/** `PosOrderline.isDeliveryLine` and `isLotTracked` (pos_order_line.js:34-39). */
export function isDeliveryLine(
  lineProductId: number | null | undefined,
  deliveryProductId: number | false | null | undefined,
): boolean {
  return Boolean(deliveryProductId && lineProductId === deliveryProductId);
}
export function isLotTracked(): false {
  return false;
}

/** `PosOrderline.getDisplayPriceWithQty` (pos_order_line.js:48-55). */
export function getDisplayPriceWithQty(
  prices: { readonly total_included: number; readonly total_excluded: number },
  ifaceTaxIncluded: string,
): number {
  return ifaceTaxIncluded === 'total' ? prices.total_included : prices.total_excluded;
}

/** `SelfOrder.isOrderAvailable` (self_order_service.js:538-549). */
export function isOrderAvailable(input: {
  readonly state: string;
  readonly amountTotal: number;
  readonly mode: string;
  readonly activeSlot: string | null | undefined;
}): boolean {
  const isDraft = input.state === 'draft';
  const isPaid = input.state === 'paid';
  const isZeroAmount = input.amountTotal === 0;
  const isKiosk = input.mode === 'kiosk';
  return (
    isDraft ||
    (isPaid && isZeroAmount && isKiosk) ||
    (isPaid && input.activeSlot === 'confirmation')
  );
}

/** Orders history listing and line name/description (order_history_page.js:14-44). */
export function getOrderHistoryRecords<
  T extends { readonly accessToken?: string | null; readonly id: number },
>(orders: readonly T[]): T[] {
  return orders.filter((order) => Boolean(order.accessToken)).sort((a, b) => b.id - a.id);
}

export function getOrderHistoryStateLabel(state: string): string {
  return state === 'draft' ? 'Current' : state;
}

export function getNameAndDescription(fullName: string): {
  readonly productName: string;
  readonly attributes: string;
} {
  const matches = fullName.match(/\(([^()]+)\)[^(]*$/);
  if (matches && matches.length > 1) {
    const attributes = matches[matches.length - 1]!.trim();
    const productName = fullName.replace(matches[0], '').trim();
    return { productName, attributes };
  }
  return { productName: fullName, attributes: '' };
}
