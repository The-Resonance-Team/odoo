import { convert, roundCurrency, type RateRow } from '@odoo/pkg-currency';
import { pythonSum } from '@odoo/pkg-tax/python-sum';

export type SaleComboBasePrice = {
  readonly comboId: bigint;
  readonly basePrice: number;
  readonly currencyId: bigint;
};

/** Caller-resolved linked combo price, ordered unique nonempty combos and item extras. */
export type SaleLineComboItemPriceInput = {
  readonly comboProductPrice: number;
  readonly combos: readonly SaleComboBasePrice[];
  readonly comboId: bigint;
  readonly itemExtraPrice: number;
  readonly noVariantPriceExtra: number;
  readonly itemCurrencyId: bigint;
  readonly currencyId: bigint;
  readonly currencyRounding: number;
  readonly rootCompanyId: bigint;
  readonly currencyRates: readonly RateRow[];
  readonly orderDate: string;
};

/** Raw sale_order_line.py:954-1012 allocation, before Monetary coercion or storage. */
export function computeSaleLineComboItemPrice(input: SaleLineComboItemPriceInput): number {
  const productPrice = input.comboProductPrice;
  const bases = input.combos.map((combo) =>
    convert(
      combo.basePrice,
      combo.currencyId,
      input.currencyId,
      input.currencyRates,
      input.rootCompanyId,
      input.orderDate,
      input.currencyRounding,
    ),
  );
  const totalBase = pythonSum(bases);
  let shares: number[];
  // Python considers NaN truthy, unlike JavaScript. Keep both guards explicit.
  if (totalBase !== 0) {
    shares = bases.map((base) =>
      roundCurrency((base * productPrice) / totalBase, input.currencyRounding),
    );
  } else {
    const evenShare = roundCurrency(productPrice / bases.length, input.currencyRounding);
    shares = bases.map(() => evenShare);
  }
  const delta = productPrice - pythonSum(shares);
  if (delta !== 0) shares[shares.length - 1] += delta;
  const extra = convert(
    input.itemExtraPrice + input.noVariantPriceExtra,
    input.itemCurrencyId,
    input.currencyId,
    input.currencyRates,
    input.rootCompanyId,
    input.orderDate,
    input.currencyRounding,
  );
  return shares[input.combos.findIndex((combo) => combo.comboId === input.comboId)] + extra;
}
