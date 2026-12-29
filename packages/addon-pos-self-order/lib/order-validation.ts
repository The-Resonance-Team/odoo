// Pure pos.order payload validation: line commands, attribute/config checks, kiosk
// payment filtering and combo hierarchy integrity.
// Sources: odoo-old/addons/pos_self_order/models/pos_order.py:120-229,332-367.
// ORM browse/search/write and controller calls stay with the caller.

import { SelfOrderUserError } from './errors';
import { POS_SAFE_PAYMENT_FIELDS } from './fields';

export const COMMAND = {
  CREATE: 0,
  UPDATE: 1,
  DELETE: 2,
  UNLINK: 3,
  LINK: 4,
  CLEAR: 5,
  SET: 6,
} as const;

export interface PosAttributeLine {
  readonly id: number;
  readonly attributeId: number;
  readonly createVariant: string;
  readonly displayType: string;
  readonly values: readonly { readonly id: number; readonly active?: boolean }[];
}

export interface PosProductFacts {
  readonly id: number;
  readonly productTmplId: number;
  readonly variantAttributeValueIds: readonly number[];
  readonly attributeLines: readonly PosAttributeLine[];
  /** `_get_own_attribute_exclusions()`: ptav id to excluded ptav ids. */
  readonly attributeExclusions: Readonly<Record<number, readonly number[]>>;
  readonly taxIds: readonly number[];
}

export interface PosPtavFacts {
  readonly id: number;
  readonly productTmplId: number;
}

export interface CheckOrderLinesContext {
  readonly existingOrderId: number | null;
  readonly existingLineIds: readonly number[];
  /** `env['product.product'].browse(id)`. */
  readonly resolveProduct: (productId: number) => PosProductFacts | undefined;
  /** `env['product.template.attribute.value'].browse(ids).exists()`. */
  readonly resolvePtavs: (ids: readonly number[]) => readonly PosPtavFacts[];
  /** `fiscal_position_id.map_tax(product.taxes_id).ids`. */
  readonly mapTaxes: (productTaxIds: readonly number[]) => readonly number[];
  /** Attribute value ids already on the updated line (including archived values). */
  readonly existingLineAttributeValueIds?: (lineId: number) => readonly number[];
}

export type PosOrderLineCommandResult =
  | readonly []
  | readonly [number, number]
  | readonly [number, number, Record<string, unknown>];

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

/** `_check_pos_order_lines` (pos_order.py:119-204). */
export function checkPosOrderLines(
  context: CheckOrderLinesContext,
  line: readonly unknown[],
): PosOrderLineCommandResult {
  const command = line[0];
  const lineId = line[1];
  if (command === COMMAND.DELETE && isInt(lineId) && context.existingLineIds.includes(lineId)) {
    return [COMMAND.DELETE, lineId];
  }
  if (command === COMMAND.UNLINK && isInt(lineId) && context.existingLineIds.includes(lineId)) {
    return [COMMAND.UNLINK, lineId];
  }
  if (command !== COMMAND.CREATE && command !== COMMAND.UPDATE) return [];
  const lineData = (line[2] ?? {}) as Record<string, unknown>;
  const productId = lineData.product_id;
  const product = isInt(productId) ? context.resolveProduct(productId) : undefined;
  if (!product) throw new SelfOrderUserError('Invalid product attribute');
  const taxIds = context.mapTaxes(product.taxIds);
  const nextCommand = command === COMMAND.CREATE ? COMMAND.CREATE : COMMAND.UPDATE;
  const idToUse = command === COMMAND.UPDATE && isInt(lineId) ? lineId : 0;
  if (nextCommand === COMMAND.UPDATE && !context.existingLineIds.includes(idToUse)) return [];

  const qty = lineData.qty;
  if (nextCommand === COMMAND.CREATE || (qty !== undefined && qty !== null)) {
    if (typeof qty === 'boolean' || typeof qty !== 'number' || !Number.isFinite(qty) || qty <= 0) {
      throw new SelfOrderUserError('Invalid quantity');
    }
  }

  const rawAttributeIds = Array.isArray(lineData.attribute_value_ids)
    ? (lineData.attribute_value_ids as readonly unknown[])
    : [];
  const requestedAttrIds = rawAttributeIds.filter(isInt);
  const foundPtavs = context.resolvePtavs(requestedAttrIds);
  if (
    new Set(foundPtavs.map((ptav) => ptav.id)).size !== new Set(requestedAttrIds).size ||
    foundPtavs.some((ptav) => ptav.productTmplId !== product.productTmplId)
  ) {
    throw new SelfOrderUserError('Invalid product attribute');
  }

  const noVariantLines = product.attributeLines.filter(
    (lineInfo) => lineInfo.createVariant === 'no_variant',
  );
  const validPtavIds = new Set(product.variantAttributeValueIds);
  for (const lineInfo of noVariantLines) {
    for (const value of lineInfo.values) {
      if (value.active !== false) validPtavIds.add(value.id);
    }
  }
  if (nextCommand === COMMAND.UPDATE && context.existingLineAttributeValueIds) {
    for (const id of context.existingLineAttributeValueIds(idToUse)) validPtavIds.add(id);
  }
  const selectedIds = foundPtavs.map((ptav) => ptav.id);
  if (selectedIds.some((id) => !validPtavIds.has(id))) {
    throw new SelfOrderUserError('Invalid product attribute');
  }

  for (const lineInfo of noVariantLines) {
    if (lineInfo.displayType === 'multi') continue;
    const valueIds = new Set(lineInfo.values.map((value) => value.id));
    const selectedForLine = selectedIds.filter((id) => valueIds.has(id));
    if (selectedForLine.length > 1) {
      throw new SelfOrderUserError('Invalid product configuration');
    }
  }

  const combination = new Set([...product.variantAttributeValueIds, ...selectedIds]);
  const excludedIds = new Set<number>();
  for (const ptavId of combination) {
    for (const excluded of product.attributeExclusions[ptavId] ?? []) {
      excludedIds.add(excluded);
    }
  }
  if ([...excludedIds].some((id) => combination.has(id))) {
    throw new SelfOrderUserError('Invalid product configuration');
  }

  const comboLineIds = Array.isArray(lineData.combo_line_ids)
    ? (lineData.combo_line_ids as readonly unknown[]).filter(isInt)
    : [];
  return [
    nextCommand,
    idToUse,
    {
      combo_id: lineData.combo_id,
      product_id: lineData.product_id,
      tax_ids: [...taxIds],
      attribute_value_ids: selectedIds,
      price_unit: lineData.price_unit,
      qty,
      price_subtotal: 0.0,
      price_subtotal_incl: 0.0,
      price_extra: lineData.price_extra,
      price_type: lineData.price_type,
      full_product_name: lineData.full_product_name,
      customer_note: lineData.customer_note,
      uuid: lineData.uuid,
      order_id: context.existingOrderId,
      combo_parent_id: lineData.combo_parent_id,
      combo_item_id: lineData.combo_item_id,
      combo_line_ids: comboLineIds,
    },
  ];
}

/** `_check_pos_order_payment` (pos_order.py:206-229). */
export function checkPosOrderPayment(
  deviceType: string,
  order: { readonly amount_total?: unknown },
  payment: readonly (readonly unknown[])[] | null | undefined,
  additionalSafeFields: readonly string[] = [],
): readonly unknown[] {
  if (deviceType !== 'kiosk' || !payment || payment.length !== 1 || payment[0]!.length !== 3) {
    return [];
  }
  const command = payment[0]![0];
  const paymentId = payment[0]![1];
  if (command !== COMMAND.CREATE || paymentId !== 0) return [];
  const paymentLine = payment[0]![2] as Record<string, unknown>;
  const orderTotal = order.amount_total !== undefined ? order.amount_total : 0;
  if (!('amount' in paymentLine) || paymentLine.amount !== orderTotal) return [];
  const safeFields = [...POS_SAFE_PAYMENT_FIELDS, ...additionalSafeFields];
  const filtered: Record<string, unknown> = {
    amount: order.amount_total,
    payment_status: 'done',
  };
  for (const field of safeFields) filtered[field] = paymentLine[field];
  return [[COMMAND.CREATE, 0, filtered]];
}

export interface ComboLineCheckNode {
  readonly id: number | string;
  readonly orderId: number | string;
  readonly productId: number | string;
  readonly comboParent?: {
    readonly id: number | string;
    readonly orderId: number | string;
    readonly productType: string;
    readonly comboIds: readonly (number | string)[];
  } | null;
  readonly comboItem?: {
    readonly comboId: number | string;
    readonly productId: number | string;
  } | null;
  readonly children: readonly {
    readonly id: number | string;
    readonly orderId: number | string;
    readonly comboParentId: number | string;
  }[];
}

/** `_check_combo_lines` (pos_order.py:332-367). */
export function checkComboLines(
  lines: readonly ComboLineCheckNode[],
  orderId: number | string,
): void {
  for (const line of lines) {
    const parent = line.comboParent ?? null;
    const comboItem = line.comboItem ?? null;
    const children = line.children;
    if (!parent && !comboItem && children.length === 0) continue;
    if (parent || comboItem) {
      if (
        !parent ||
        !comboItem ||
        parent.orderId !== orderId ||
        parent.productType !== 'combo' ||
        !parent.comboIds.includes(comboItem.comboId) ||
        comboItem.productId !== line.productId
      ) {
        throw new SelfOrderUserError('Invalid combo line');
      }
    }
    for (const child of children) {
      if (child.orderId !== orderId || child.comboParentId !== line.id) {
        throw new SelfOrderUserError('Invalid combo line');
      }
    }
  }
}
