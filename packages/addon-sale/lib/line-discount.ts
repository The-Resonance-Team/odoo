import { roundCurrency } from '@odoo/pkg-currency';

/** Normalized facts; callers resolve feature, rule, company prices and decimal precision. */
export interface SaleLineDiscountInput {
  readonly discountFeatureEnabled: boolean;
  readonly discountPrecision: number;
  readonly hasProduct: boolean;
  readonly displayType: string | null;
  readonly hasPricelist: boolean;
  readonly hasProductUom: boolean;
  readonly isComboItem: boolean;
  readonly linkedLineDiscount: number;
  readonly showDiscount: boolean;
  readonly pricelistPrice: number;
  readonly pricelistBasePrice: number;
  readonly discount: number;
}

/** Odoo sale_order_line.py:1015-1046; pure compute, not automatic stored-field integration. */
export function computeSaleLineDiscount(input: SaleLineDiscountInput): number {
  const enabled = input.discountFeatureEnabled;
  const precision = input.discountPrecision;
  const reset = !input.hasProduct || Boolean(input.displayType);
  if (!(input.hasPricelist && enabled && input.hasProductUom)) {
    return reset ? 0 : input.discount;
  }
  if (input.isComboItem) return input.linkedLineDiscount;
  if (!input.showDiscount) return 0;
  const price = input.pricelistPrice;
  const base = input.pricelistBasePrice;
  if (base === 0) return 0;
  const discount = ((base - price) / base) * 100;
  if (!((discount > 0 && base > 0) || (discount < 0 && base < 0))) return 0;
  const factor = 10 ** -precision;
  // Source precision_digits can underflow; roundCurrency requires a positive factor.
  return factor === 0 ? 0 : roundCurrency(discount, factor);
}
