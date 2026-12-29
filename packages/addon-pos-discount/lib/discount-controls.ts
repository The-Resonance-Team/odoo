// Pure decisions from the pos_discount browser components: control buttons,
// product screen numpad, order summary key handling and ticket screen guards.
// Localization, dialogs, number parsing, localStorage and model mutations stay
// with the caller.

import type { GlobalDiscountSelection } from './types';

export const LAST_DISCOUNT_TYPE_KEY_PREFIX = 'pos_discount_last_type_used_';

export function lastDiscountTypeUsedKey(posConfigId: number | string): string {
  return `${LAST_DISCOUNT_TYPE_KEY_PREFIX}${posConfigId}`;
}

/** `localStorage.getItem(key) || "percent"`. */
export function lastDiscountTypeUsed(storedValue: string | null | undefined): string {
  return storedValue || 'percent';
}

export interface DiscountTypeOption {
  readonly name: 'fixed' | 'percent';
  readonly symbol: string;
}

/** The `NumberPopup.types` selection map. */
export function discountTypeOptions(currencySymbol: string): DiscountTypeOption[] {
  return [
    { name: 'fixed', symbol: currencySymbol },
    { name: 'percent', symbol: '%' },
  ];
}

/** `this.pos.config.discount_pc || 0` before locale formatting. */
export function discountStartingValue(discountPc: number | null | undefined): number {
  return discountPc || 0;
}

/** Percent payloads are clamped to 0..100; fixed payloads pass through. */
export function normalizeDiscountValue(value: number, type: 'fixed' | 'percent'): number {
  if (type === 'percent') return Math.max(0, Math.min(100, value));
  return value;
}

/** `formatDisplayedValue`: percent appends a space and percent sign; fixed uses the caller formatter. */
export function formatDiscountDisplayedValue(
  value: string | number,
  type: string,
  formatFixed: (amount: number) => string,
): string {
  if (type === 'fixed') {
    return formatFixed(typeof value === 'string' ? Number.parseFloat(value) : value);
  }
  if (type === 'percent') return `${value} %`;
  return String(value);
}

export const DISCOUNT_LINE_DISABLED_NUMPAD_VALUES = new Set(['quantity', 'discount', 'price', '-']);

/** `ProductScreen.getNumpadButtons` patch. */
export function getNumpadButtonsForDiscount<T extends { readonly value: string }>(
  buttons: readonly T[],
  selectedOrderlineIsDiscountLine: boolean,
): readonly T[] {
  if (!selectedOrderlineIsDiscountLine) return buttons;
  return buttons.map((button) =>
    DISCOUNT_LINE_DISABLED_NUMPAD_VALUES.has(button.value) ? { ...button, disabled: true } : button,
  );
}

export type DiscountLineKeyAction =
  | { readonly action: 'delegate' }
  | { readonly action: 'ignore' }
  | { readonly action: 'error' }
  | { readonly action: 'remove'; readonly numpadMode: 'quantity' };

/** `OrderSummary.updateSelectedOrderline` patch decision. */
export function planDiscountLineKeyEdit(input: {
  readonly selectedOrderlineIsDiscountLine: boolean;
  readonly key: string;
  readonly isRefund: boolean;
}): DiscountLineKeyAction {
  if (!input.selectedOrderlineIsDiscountLine) return { action: 'delegate' };
  if (!['Backspace', 'Delete'].includes(input.key)) return { action: 'ignore' };
  if (input.isRefund) return { action: 'error' };
  return { action: 'remove', numpadMode: 'quantity' };
}

export interface TicketOrderLineRef {
  readonly id: number;
  readonly isDiscountLine: boolean;
}

/** `TicketScreen._onUpdateSelectedOrderline`: the selected line is a discount line. */
export function isDiscountLineSelection(
  orderlines: readonly TicketOrderLineRef[],
  selectedOrderlineId: number,
): boolean {
  return Boolean(orderlines.find((line) => line.id === selectedOrderlineId)?.isDiscountLine);
}

export interface FinalizedDiscountClickInput {
  readonly finalized: boolean;
  readonly selectedOrderlineId: number | null;
  readonly orderlineId: number;
  readonly productId: number;
  readonly discountProductId?: number | null;
}

/** `TicketScreen.onClickOrderline`: refuse reopening a finalized discount line. */
export function shouldBlockFinalizedDiscountLineClick(input: FinalizedDiscountClickInput): boolean {
  return Boolean(
    input.finalized &&
    input.selectedOrderlineId === input.orderlineId &&
    input.productId === input.discountProductId,
  );
}

/** `TicketScreen.onDoRefund`: carry the refunded order's discount to the destination. */
export function refundDiscountPlan(
  discountLineCount: number | null | undefined,
  hasDestinationOrder: boolean,
  globalDiscountPc: GlobalDiscountSelection,
): GlobalDiscountSelection | null {
  if (!discountLineCount || !hasDestinationOrder) return null;
  return { value: globalDiscountPc.value, type: globalDiscountPc.type };
}

export const DISCOUNT_LINE_EDIT_ERROR = {
  title: 'Oh snap !',
  body: 'You cannot edit a discount line.',
} as const;
