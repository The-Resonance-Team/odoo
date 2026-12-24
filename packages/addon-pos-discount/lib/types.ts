// Shared plain types for the pure pos_discount port.

export type DiscountType = 'fixed' | 'percent';

/** The value/type pair the POS stores on an order as `globalDiscountPc`. */
export interface GlobalDiscountSelection {
  readonly value: number;
  readonly type: DiscountType;
}
