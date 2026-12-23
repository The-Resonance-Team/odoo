// Pure port of the Chile account.move.line amounts.
//
// Source: odoo-old/addons/l10n_cl/models/account_move_line.py (Odoo 20 @
// 67611077d3ee). Recordsets stay in the caller: these functions take the line
// values and currency metadata Odoo reads.
import { roundCurrency } from '@odoo/pkg-currency';
import {
  computeAll,
  floatRepr,
  type GroupTaxInput,
  type RoundingMethodInput,
  type TaxInput,
} from '@odoo/pkg-tax';

import type { ClCurrencyInfo } from './move-amounts';
import { pythonRound } from './python-compat';

/** A line tax with the SII code the Chile filter reads. */
export interface ClTaxWithSiiCode {
  readonly siiCode: number | null;
  readonly tax: TaxInput | GroupTaxInput;
}

export interface ClPricesAndTaxesInput {
  readonly priceUnit: number;
  /** `self.price_subtotal`, already computed. */
  readonly priceSubtotal: number;
  readonly quantity: number;
  readonly discount: number | null;
  /** `self.tax_ids`. */
  readonly taxes: readonly ClTaxWithSiiCode[];
  /** `self.move_id._l10n_cl_include_sii()`, selecting only SII code 14 taxes. */
  readonly includeSii: boolean;
  /** The line currency rounding. */
  readonly precisionRounding: number;
  /** The company rounding method: Odoo passes 'round_globally' on the first call. */
  readonly roundingMethod: RoundingMethodInput;
  /** The rounding method of the second/third compute_all call (company context). */
  readonly defaultRoundingMethod: RoundingMethodInput;
}

export interface ClPricesAndTaxesValues {
  readonly priceUnit: number;
  readonly priceSubtotal: number;
  readonly priceNet: number;
}

/**
 * `_l10n_cl_prices_and_taxes` (account_move_line.py:10-40): when the SII taxes
 * are shown only VAT taxes are included, otherwise every line tax is; with no
 * included tax the unit price is the untaxed total, else the tax-included
 * total. `price_net` applies the discount to that unit price.
 *
 * Odoo passes `rounding_method='round_globally'` on the first compute only; the
 * others use the company's method from the context, which is why the port
 * takes both methods.
 */
export function pricesAndTaxes(input: ClPricesAndTaxesInput): ClPricesAndTaxesValues {
  const includedTaxes = input.includeSii
    ? input.taxes.filter((entry) => entry.siiCode === 14)
    : input.taxes;
  const discountFactor = 1 - (input.discount ?? 0) / 100;
  let priceUnit: number;
  let priceSubtotal: number;
  const compute = (
    taxes: readonly ClTaxWithSiiCode[],
    price: number,
    quantity: number,
    roundingMethod: RoundingMethodInput,
  ): number =>
    computeAll({
      priceUnit: price,
      quantity,
      taxes: taxes.map((entry) => entry.tax),
      precisionRounding: input.precisionRounding,
      roundingMethod,
    }).totalIncluded;
  if (includedTaxes.length === 0) {
    const result = computeAll({
      priceUnit: input.priceUnit,
      quantity: 1,
      taxes: input.taxes.map((entry) => entry.tax),
      precisionRounding: input.precisionRounding,
      roundingMethod: 'round_globally',
    });
    priceUnit = result.totalExcluded;
    priceSubtotal = input.priceSubtotal;
  } else {
    priceUnit = compute(includedTaxes, input.priceUnit, 1, input.defaultRoundingMethod);
    const price = input.priceUnit * discountFactor;
    priceSubtotal = compute(includedTaxes, price, input.quantity, input.defaultRoundingMethod);
  }
  return {
    priceUnit,
    priceSubtotal,
    priceNet: priceUnit * discountFactor,
  };
}

/** One second-currency block of _l10n_cl_get_line_amounts. */
export interface ClLineSecondCurrency {
  readonly price: number;
  readonly currencyName: string;
  /** `round(inverse_rate, 4)`. */
  readonly conversionRate: number;
  readonly amountDiscount: number;
  readonly totalAmount: number;
  readonly roundCurrency: number;
}

export interface ClLineAmountsValues {
  readonly kind: 'product';
  readonly decimalPlaces: number;
  /** `round(price_unit, 6)`. */
  readonly priceItem: number;
  /** `round(price_item_document, 2)`. */
  readonly priceItemDocument: number;
  readonly priceLineDocument: number;
  readonly totalDiscount: number;
  readonly priceSubtotal: number;
  /** `bool(not tax_ids)`. */
  readonly exempt: boolean;
  readonly mainCurrency: ClCurrencyInfo;
  readonly secondCurrency?: ClLineSecondCurrency;
  readonly lineDescription: string | null;
}

export interface ClNonProductLineAmounts {
  readonly kind: 'non_product';
  readonly priceSubtotal: 0;
}

export type ClLineAmountsResult = ClLineAmountsValues | ClNonProductLineAmounts;

export interface ClLineAmountsInput {
  readonly displayType: string | null;
  readonly priceSubtotal: number;
  readonly priceTotal: number;
  readonly priceUnit: number;
  readonly quantity: number;
  /** \`self.balance\`, the amount in the company currency. */
  readonly balance: number;
  /** A percentage (Odoo's discount field). */
  readonly discount: number;
  readonly taxIds: readonly number[];
  /** `self.label`. */
  readonly label: string | null;
  /** `self.currency_id`. */
  readonly lineCurrency: ClCurrencyInfo;
  /** `self.move_id.currency_id` (the comparison currency of the source). */
  readonly moveCurrency: ClCurrencyInfo;
  /** `self.move_id.company_id.currency_id`. */
  readonly companyCurrency: ClCurrencyInfo;
  readonly invoiceCurrencyRate: number | null;
  readonly documentTypeIsExport: boolean;
  readonly documentTypeIsElectronicTicket: boolean;
  /**
   * `_format_length`, which is not defined anywhere in the pinned l10n_cl
   * source. Identity by default; the gap is recorded in docs/diff/l10n-cl.md.
   */
  readonly formatLength?: (name: string, length: number) => string;
}

/**
 * `_l10n_cl_get_line_amounts` (account_move_line.py:42-142): the line values
 * of the Chilean electronic documents (DTE). Non-product lines return only
 * `{'price_subtotal': 0}` in Odoo, modelled here as the 'non_product' result.
 */
export function lineAmounts(input: ClLineAmountsInput): ClLineAmountsResult {
  if (input.displayType !== 'product') {
    return { kind: 'non_product', priceSubtotal: 0 };
  }
  const lineSign =
    input.priceSubtotal === 0 ? 0 : input.priceSubtotal / Math.abs(input.priceSubtotal);
  const exportDocument = input.documentTypeIsExport;
  const domesticInvoiceOtherCurrency =
    input.moveCurrency.name !== input.companyCurrency.name && !exportDocument;
  let mainCurrency: ClCurrencyInfo;
  let secondCurrency: ClCurrencyInfo;
  let mainAmount: number;
  let secondAmount: number;
  let inverseRate: number;
  const rate = input.invoiceCurrencyRate;
  if (!exportDocument) {
    mainCurrency = input.companyCurrency;
    secondCurrency = input.lineCurrency;
    mainAmount = input.balance;
    secondAmount = input.priceSubtotal;
    inverseRate = domesticInvoiceOtherCurrency ? (rate ? 1 / rate : 1) : 1;
  } else {
    mainCurrency = input.lineCurrency;
    secondCurrency = input.companyCurrency;
    mainAmount = input.priceSubtotal;
    secondAmount = input.balance;
    inverseRate = rate ? 1 / rate : 1;
  }
  const priceSubtotal = Math.abs(mainAmount) * lineSign;
  let priceUnit: number;
  let priceItemDocument: number;
  let priceLineDocument: number;
  if (input.quantity !== 0 && input.discount !== 100) {
    priceUnit = priceSubtotal / Math.abs(input.quantity) / (1 - input.discount / 100);
    if (input.documentTypeIsElectronicTicket) {
      priceItemDocument = input.priceTotal / Math.abs(input.quantity) / (1 - input.discount / 100);
      priceLineDocument = input.priceTotal;
    } else {
      priceItemDocument = priceUnit;
      priceLineDocument = priceSubtotal;
    }
  } else {
    priceItemDocument = 0;
    priceLineDocument = 0;
    priceUnit = input.priceUnit;
  }
  const priceBeforeDiscount =
    input.discount === 100
      ? priceUnit * input.quantity
      : priceSubtotal / (1 - input.discount / 100);
  const discountAmount = (priceBeforeDiscount * input.discount) / 100;
  const values: {
    decimalPlaces: number;
    priceItem: number;
    priceItemDocument: number;
    priceLineDocument: number;
    totalDiscount: number;
    priceSubtotal: number;
    exempt: boolean;
    mainCurrency: ClCurrencyInfo;
    secondCurrency?: ClLineSecondCurrency;
    lineDescription: string | null;
  } = {
    decimalPlaces: mainCurrency.decimalPlaces,
    priceItem: pythonRound(priceUnit, 6),
    priceItemDocument: pythonRound(priceItemDocument, 2),
    priceLineDocument,
    totalDiscount: roundCurrency(discountAmount, mainCurrency.rounding),
    priceSubtotal: roundCurrency(priceSubtotal, mainCurrency.rounding),
    exempt: input.taxIds.length === 0,
    mainCurrency,
    lineDescription: input.label,
  };
  if (domesticInvoiceOtherCurrency || exportDocument) {
    const priceSubtotalSecond = Math.abs(secondAmount) * lineSign;
    const priceUnitSecond =
      input.quantity !== 0 && input.discount !== 100
        ? priceSubtotalSecond / Math.abs(input.quantity) / (1 - input.discount / 100)
        : input.priceUnit;
    const discountAmountSecond = priceUnitSecond * input.quantity - priceSubtotalSecond;
    const formatLength = input.formatLength ?? ((name: string) => name);
    values.secondCurrency = {
      price: roundCurrency(priceUnitSecond, secondCurrency.rounding),
      currencyName: formatLength(secondCurrency.name, 3),
      conversionRate: pythonRound(inverseRate, 4),
      amountDiscount: roundCurrency(discountAmountSecond, secondCurrency.rounding),
      totalAmount: roundCurrency(priceSubtotalSecond, secondCurrency.rounding),
      roundCurrency: secondCurrency.decimalPlaces,
    };
  }
  values.lineDescription =
    values.secondCurrency && !exportDocument
      ? `${input.label ?? 'False'} (${values.secondCurrency.currencyName}: ${floatRepr(
          values.secondCurrency.price,
          values.secondCurrency.roundCurrency,
        )} @ ${floatRepr(
          roundCurrency(
            values.secondCurrency.conversionRate,
            10 ** -values.secondCurrency.roundCurrency,
          ),
          values.secondCurrency.roundCurrency,
        )})`
      : input.label;
  return { kind: 'product', ...values };
}
