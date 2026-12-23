/**
 * `product.template._construct_tax_string` (models/product_template.py:13-64):
 * the "(= ... Incl. Taxes, ... Excl. Taxes, ... Tax Withheld)" suffix, with the
 * withheld amount computed from the withholding taxes of the company.
 */

import { compareCurrencyAmounts, isCurrencyZero } from '@odoo/pkg-currency';
import { computeAll, computeBaseLinesTaxDetails } from '@odoo/pkg-tax';

import type { CompanyInput, CurrencyInput, GroupTaxInput, TaxInput } from '@odoo/pkg-tax';

/** Input of `constructTaxString`. */
export interface TaxStringValues {
  readonly price: number;
  /** `product.taxes_id` filtered on the current company. */
  readonly taxes: readonly (TaxInput | GroupTaxInput)[];
  /** `product.currency_id`, the currency the amounts are compared and shown in. */
  readonly currency: CurrencyInput;
  /** The current company. */
  readonly company: CompanyInput;
  /** `format_amount(env, amount, currency)`, which owns the locale and symbol. */
  readonly formatAmount: (amount: number) => string;
}

/** What `constructTaxString` computed, including the pieces before joining. */
export interface TaxStringResult {
  /** `compute_all(price)['total_included']`. */
  readonly included: number;
  /** `compute_all(price)['total_excluded']`. */
  readonly excluded: number;
  /** The withholding tax amounts, negated and summed. */
  readonly withheldAmount: number;
  readonly parts: readonly string[];
  /** Odoo's final string: the joined parts in parentheses, or a single space. */
  readonly taxString: string;
}

/**
 * `_construct_tax_string` (models/product_template.py:13-64): the tax string
 * lists the included and excluded totals when they differ from the price, plus
 * the withheld amount when one is non-zero at the currency rounding. The
 * withheld amount is the negated sum of the withholding tax amounts computed on
 * the price, in the company currency, accounting data included.
 */
export function constructTaxString(values: TaxStringValues): TaxStringResult {
  const computed = computeAll({
    priceUnit: values.price,
    quantity: 1.0,
    taxes: values.taxes,
    precisionRounding: values.currency.rounding,
    roundingMethod: values.company.taxCalculationRoundingMethod,
  });
  const included = computed.totalIncluded;
  const excluded = computed.totalExcluded;

  let withheldAmount = 0.0;
  if (values.taxes.length > 0) {
    const [baseLine] = computeBaseLinesTaxDetails(
      [
        {
          id: 0,
          priceUnit: values.price,
          quantity: 1.0,
          taxes: values.taxes,
          currency: values.company.currency,
          rate: 1.0,
        },
      ],
      values.company,
      {
        enabledOptions: ['withholding-taxes-excluded-from-totals'],
        optionContext: { calculateWithholdingTaxes: true },
      },
    );
    for (const taxData of baseLine?.taxDetails.taxesData ?? []) {
      if (taxData.tax.isWithholdingTax === true) withheldAmount -= taxData.taxAmountCurrency;
    }
  }

  const parts: string[] = [];
  if (compareCurrencyAmounts(included, values.price, values.currency.rounding) !== 0) {
    parts.push(`${values.formatAmount(included)} Incl. Taxes`);
  }
  if (compareCurrencyAmounts(excluded, values.price, values.currency.rounding) !== 0) {
    parts.push(`${values.formatAmount(excluded)} Excl. Taxes`);
  }
  if (!isCurrencyZero(withheldAmount, values.currency.rounding)) {
    parts.push(`${values.formatAmount(withheldAmount)} Tax Withheld`);
  }
  return {
    included,
    excluded,
    withheldAmount,
    parts,
    taxString: parts.length > 0 ? `(= ${parts.join(', ')})` : ' ',
  };
}
