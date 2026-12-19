// Pure ports of the preparation ticket grouping and splitting of Odoo 20.
// Source: odoo-old/addons/point_of_sale/receipt/pos_order_receipt.py
//   _prepare_preparation_grouped_data :345-359
//   _split_receipts_per_product       :361-411
// and the service fee display of _order_receipt_generate_line_data :129-179.

import type { OpaqueId } from './common';

export interface PreparationChangeLine {
  readonly group?: { readonly name?: string; readonly index?: number } | null;
  readonly [key: string]: unknown;
}

export interface PreparationChange<T extends PreparationChangeLine> {
  readonly data?: readonly T[];
  readonly groupedData?: readonly {
    readonly name: string;
    readonly index: number;
    readonly data: readonly T[];
  }[];
  readonly [key: string]: unknown;
}

export interface GroupedPreparationChange<T extends PreparationChangeLine> {
  readonly name: string;
  readonly index: number;
  readonly data: readonly T[];
}

/**
 * _prepare_preparation_grouped_data: when any line carries a group, the lines
 * are grouped by group name (first index wins) and the groups sorted by index.
 * Odoo mutates the dict; the port returns a copy with `groupedData`.
 */
export function preparePreparationGroupedData<T extends PreparationChangeLine>(
  change: PreparationChange<T>,
): PreparationChange<T> & { readonly groupedData?: readonly GroupedPreparationChange<T>[] } {
  const data = change.data ?? [];
  if (data.length === 0 || !data.some((line) => line.group)) return change;
  const grouped = new Map<string, { name: string; index: number; data: T[] }>();
  for (const line of data) {
    const name = line.group?.name ?? '';
    const index = line.group?.index ?? -1;
    const existing = grouped.get(name);
    if (existing) {
      existing.data.push(line);
    } else {
      grouped.set(name, { name, index, data: [line] });
    }
  }
  return {
    ...change,
    groupedData: [...grouped.values()].sort((left, right) => left.index - right.index),
  };
}

export interface SplitReceiptLine {
  readonly uuid: OpaqueId;
  readonly comboParentUuid?: OpaqueId | null;
  readonly quantity: number;
  readonly uomIsBaseUnit: boolean;
  /** The preparation group (a restaurant course), when the line has one. */
  readonly group?: { readonly name?: string; readonly index?: number } | null;
  readonly [key: string]: unknown;
}

export interface SplitReceipt {
  readonly data?: readonly SplitReceiptLine[];
  readonly [key: string]: unknown;
}

/**
 * _split_receipts_per_product: one ticket per sold unit when the line is a
 * whole quantity in the base unit of measure, with the combo children kept on
 * their parent's ticket; a weighted line stays on a single ticket. Grouped data
 * is recomputed on each split ticket, as Odoo does in place.
 */
export function splitReceiptsPerProduct(receiptsData: readonly SplitReceipt[]): SplitReceipt[] {
  const result: SplitReceipt[] = [];
  for (const receipt of receiptsData) {
    const data = receipt.data ?? [];
    if (data.length === 0) {
      result.push(receipt);
      continue;
    }
    const childrenByParentUuid = new Map<OpaqueId, SplitReceiptLine[]>();
    for (const line of data) {
      if (!line.comboParentUuid) continue;
      const children = childrenByParentUuid.get(line.comboParentUuid) ?? [];
      children.push(line);
      childrenByParentUuid.set(line.comboParentUuid, children);
    }
    const items: SplitReceiptLine[][] = [];
    for (const line of data) {
      if (line.comboParentUuid) continue;
      const children = childrenByParentUuid.get(line.uuid) ?? [];
      items.push(children.length > 0 ? [line, ...children] : [line]);
    }
    for (const itemLines of items) {
      const parentLine = itemLines[0];
      const isCombo = itemLines.length > 1;
      const qty = parentLine.quantity;
      if (!Number.isInteger(qty) || !parentLine.uomIsBaseUnit) {
        result.push(
          preparePreparationGroupedData<SplitReceiptLine>({
            ...receipt,
            data: itemLines.map((line) => ({ ...line, quantity: line.quantity })),
          }),
        );
        continue;
      }
      const parentQty = Math.trunc(qty);
      for (let i = 0; i < Math.abs(parentQty); i += 1) {
        const ticketLines = itemLines.map((line) => {
          const lineQty = Math.trunc(line.quantity);
          const perUnitQty = isCombo && line.comboParentUuid ? lineQty / parentQty : 1;
          return {
            ...line,
            quantity: lineQty > 0 ? perUnitQty : -perUnitQty,
          };
        });
        result.push(
          preparePreparationGroupedData<SplitReceiptLine>({ ...receipt, data: ticketLines }),
        );
      }
    }
  }
  return result;
}

export interface ServiceFeeDisplayInput {
  readonly isPercent: boolean;
  readonly serviceFeeAmount: number;
  readonly serviceFeeBasedOn: 'pre_discount' | 'post_discount';
  readonly priceSubtotalIncl: number;
  readonly formatCurrency: (amount: number) => string;
}

export interface ServiceFeeDisplayInfo {
  readonly amount: string;
  readonly description: string;
}

/**
 * _order_receipt_generate_line_data's service fee info: a percentage shows its
 * rate and which total it is taken from, a fixed fee shows its amount.
 */
export function getServiceFeeDisplayInfo(input: ServiceFeeDisplayInput): ServiceFeeDisplayInfo {
  return {
    amount: input.isPercent
      ? `${input.serviceFeeAmount * 100}%`
      : input.formatCurrency(input.priceSubtotalIncl),
    description: input.isPercent
      ? input.serviceFeeBasedOn === 'pre_discount'
        ? ' (before discount)'
        : ' (after discount)'
      : '',
  };
}

export interface ReceiptLineDisplayPriceInput {
  readonly priceSubtotal: number;
  readonly priceSubtotalIncl: number;
  readonly comboLines?: readonly {
    readonly priceSubtotal: number;
    readonly priceSubtotalIncl: number;
  }[];
  readonly ifaceTaxIncluded: 'total' | 'subtotal';
}

/**
 * _order_receipt_generate_line_data: the displayed subtotal is the line plus
 * its combo children, on the field the config displays.
 */
export function computeReceiptLineDisplayPrice(input: ReceiptLineDisplayPriceInput): number {
  const field = input.ifaceTaxIncluded === 'total' ? 'priceSubtotalIncl' : 'priceSubtotal';
  const lines = [input, ...(input.comboLines ?? [])];
  return lines.reduce((sum, line) => sum + line[field], 0);
}
