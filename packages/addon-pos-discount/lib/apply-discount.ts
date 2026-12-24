// Pure part of Odoo 20 pos_discount `PosStore.applyDiscount` and its update
// listeners (`static/src/app/services/pos_store.js`). Tax computation
// (`accountTaxHelpers.prepare_global_discount_lines`) and the order writes
// stay with the caller; the caller passes the prepared base lines.

import { isGlobalDiscountApplicable, type DiscountOrderLineFacts } from './pos-order-line';
import type { DiscountType } from './types';

export interface TaxRef {
  readonly id: number;
}

/** `taxKey(taxIds)`: ids sorted numerically and joined with underscores. */
export function discountTaxKey(taxIds: readonly TaxRef[]): string {
  return taxIds
    .map((tax) => tax.id)
    .sort((a, b) => a - b)
    .join('_');
}

export interface DiscountLineWithTaxes {
  readonly taxIds: readonly TaxRef[];
}

/** The `discountLinesMap` keyed by tax key; later duplicates replace earlier ones. */
export function groupDiscountLinesByTaxKey<T extends DiscountLineWithTaxes>(
  lines: readonly T[] | null | undefined,
): Map<string, T> {
  const map = new Map<string, T>();
  for (const line of lines ?? []) map.set(discountTaxKey(line.taxIds), line);
  return map;
}

/** `lines.filter(line => line.isGlobalDiscountApplicable())`. */
export function globalDiscountApplicableLines<T extends DiscountOrderLineFacts>(
  lines: readonly T[],
): T[] {
  return lines.filter((line) => isGlobalDiscountApplicable(line));
}

/** Fixed discounts mirror their sign on refunds; percentages already follow the base. */
export function discountAmountForOrder(
  value: number,
  type: DiscountType,
  isRefund: boolean,
): number {
  return type === 'fixed' && isRefund ? -value : value;
}

export interface GlobalDiscountBaseLine {
  readonly productId: number;
  readonly productTemplateId?: number | null;
  readonly priceUnit: number;
  readonly quantity: number;
  readonly taxIds: readonly TaxRef[];
  readonly extraTaxData?: Readonly<Record<string, unknown>> | null;
}

export interface ExistingDiscountLine {
  readonly id: number;
  readonly taxIds: readonly TaxRef[];
}

export interface DiscountExtraTaxData extends Record<string, unknown> {
  discount_value: number;
  discount_type: DiscountType;
}

export interface DiscountLineUpdate {
  readonly lineId: number;
  readonly taxKey: string;
  readonly priceUnit: number;
  readonly extraTaxData: DiscountExtraTaxData;
}

export interface DiscountLineCreation {
  readonly taxKey: string;
  readonly productId: number;
  readonly productTemplateId: number | null;
  readonly priceUnit: number;
  readonly quantity: number;
  readonly taxLinkCommands: readonly (readonly ['link', number])[];
  readonly extraTaxData: DiscountExtraTaxData;
}

export interface GlobalDiscountLinePlan {
  readonly isGlobalDiscountBtnClicked: boolean;
  readonly updates: readonly DiscountLineUpdate[];
  readonly creations: readonly DiscountLineCreation[];
  readonly deletions: readonly number[];
  readonly lastCreatedTaxKey: string | null;
  readonly selectLastCreatedLine: boolean;
  readonly numpadMode: 'price' | null;
}

export interface PlanDiscountLinesInput {
  readonly baseLines: readonly GlobalDiscountBaseLine[];
  readonly existingDiscountLines?: readonly ExistingDiscountLine[] | null;
  readonly value: number;
  readonly type: DiscountType;
}

/** The loop body of `applyDiscount`: update matching lines, create missing, delete stale. */
export function planGlobalDiscountLines(input: PlanDiscountLinesInput): GlobalDiscountLinePlan {
  const existingByKey = groupDiscountLinesByTaxKey(input.existingDiscountLines);
  const isGlobalDiscountBtnClicked = existingByKey.size === 0;
  const updates: DiscountLineUpdate[] = [];
  const creations: DiscountLineCreation[] = [];
  let lastCreatedTaxKey: string | null = null;

  for (const baseLine of input.baseLines) {
    const extraTaxData: DiscountExtraTaxData = {
      ...(baseLine.extraTaxData ?? {}),
      discount_value: input.value,
      discount_type: input.type,
    };
    const key = discountTaxKey(baseLine.taxIds);
    const existingLine = existingByKey.get(key);
    if (existingLine) {
      updates.push({
        lineId: existingLine.id,
        taxKey: key,
        priceUnit: baseLine.priceUnit,
        extraTaxData,
      });
      existingByKey.delete(key);
    } else {
      creations.push({
        taxKey: key,
        productId: baseLine.productId,
        productTemplateId: baseLine.productTemplateId ?? null,
        priceUnit: baseLine.priceUnit,
        quantity: baseLine.quantity,
        taxLinkCommands: baseLine.taxIds.map((tax) => ['link', tax.id] as const),
        extraTaxData,
      });
      lastCreatedTaxKey = key;
    }
  }

  const deletions = [...existingByKey.values()].map((line) => line.id);
  const selectLastCreatedLine = lastCreatedTaxKey !== null && isGlobalDiscountBtnClicked;
  return {
    isGlobalDiscountBtnClicked,
    updates,
    creations,
    deletions,
    lastCreatedTaxKey,
    selectLastCreatedLine,
    numpadMode: selectLastCreatedLine ? 'price' : null,
  };
}

export const NO_DISCOUNT_PRODUCT_DIALOG = {
  title: 'No discount product found',
  body:
    "The discount product seems misconfigured. Make sure it is flagged as 'Can be Sold' and " +
    "'Available in Point of Sale'.",
} as const;

/** `if (product === undefined) { this.dialog.add(AlertDialog, ...); return; }`. */
export function discountProductAlert(product: unknown): typeof NO_DISCOUNT_PRODUCT_DIALOG | null {
  return product === undefined ? NO_DISCOUNT_PRODUCT_DIALOG : null;
}

export interface DraftOrderDiscountState {
  readonly state: string;
  readonly globalDiscountValue: number | null | undefined;
}

/** `updateOrderDiscount`: draft orders with a truthy global discount value. */
export function shouldReapplyGlobalDiscount(
  order: DraftOrderDiscountState | null | undefined,
): boolean {
  if (!order || order.state !== 'draft') return false;
  return Boolean(order.globalDiscountValue);
}

/** `getLinesToMerge`: drop discount lines when the destination keeps its own discount. */
export function linesToMergeForDestination<T extends { readonly isDiscountLine: boolean }>(
  lines: readonly T[],
  destinationGlobalDiscountValue: number | null | undefined | false,
): readonly T[] {
  if (destinationGlobalDiscountValue) {
    return lines.filter((line) => !line.isDiscountLine);
  }
  return lines;
}

export interface LineUpdateFacts {
  readonly isDiscountLine: boolean;
  readonly isServiceFeeLine: boolean;
}

/** The pos.order.line `update` listener ignores discount and service-fee lines. */
export function shouldReapplyDiscountOnLineUpdate(
  line: LineUpdateFacts | null | undefined,
): boolean {
  return Boolean(line && !line.isDiscountLine && !line.isServiceFeeLine);
}

/** The pos.order `update` listener reacts to accounting field updates only. */
export function isDiscountAccountingFieldUpdate(
  fields: readonly string[] | null | undefined,
  accountingFields: ReadonlySet<string>,
): boolean {
  return Boolean(fields?.some((field) => accountingFields.has(field)));
}
