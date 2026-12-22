// The per-line JSON items of the FBR e-invoice payload.
// Source: odoo-old/addons/l10n_pk_edi/models/account_move.py:212-276
// (_get_l10n_pk_edi_line_details) at Odoo 20 commit 67611077d3ee.
// Recordsets and the ORM selection reads stay in the caller: this takes the
// already-read field values and returns the exact payload objects.

import { roundCurrency } from '@odoo/pkg-currency';

import { jsonFloatRound, rateTag } from './float';
import { PK_SALE_TYPE_RATE_OVERRIDES, fbrUomLabel, saleTypeLabel } from './selections';
import type { PkTaxValues } from './tax';

export interface PkCurrency {
  /** `res.currency.decimal_places`. */
  readonly decimalPlaces: number;
  /** `res.currency.rounding`. */
  readonly rounding: number;
}

export interface PkInvoiceLineInput {
  readonly name?: string | false | null;
  readonly productDisplayName?: string | false | null;
  readonly hsCode?: string | false | null;
  readonly quantity: number;
  readonly priceUnit: number;
  readonly priceSubtotal: number;
  readonly priceTotal: number;
  readonly discount?: number;
  /** `product.lst_price`, the per-unit printed retail price. */
  readonly productListPrice: number;
  /** `line.product_uom_id.l10n_pk_edi_uom_code`. */
  readonly uomCode?: string | false | null;
  readonly saleType?: string | false | null;
  /** `line.l10n_pk_edi_sro_id.name`; False when no SRO is set. */
  readonly sroScheduleName?: string | false | null;
  /** `line.l10n_pk_edi_sro_item_id.name`; False when no item is set. */
  readonly sroItemSerialNo?: string | false | null;
  readonly taxValues: PkTaxValues;
}

/** One `items` entry, with Odoo's exact JSON types (empty strings and false kept). */
export interface PkInvoiceLinePayload {
  hsCode: string;
  productDescription: string;
  rate: string;
  uoM: string;
  quantity: number;
  totalValues: number;
  valueSalesExcludingST: number;
  fixedNotifiedValueOrRetailPrice: number | '';
  salesTaxApplicable: number;
  salesTaxWithheldAtSource: number;
  extraTax: '';
  furtherTax: number;
  sroScheduleNo: string | false;
  fedPayable: number;
  discount: number;
  saleType: string;
  sroItemSerialNo: string | false;
}

/**
 * The line filter of _get_l10n_pk_edi_line_details (:225): notes, sections and
 * rounding lines carry no taxable base. An unset display type is a product line.
 */
export function isPkInvoiceLine(displayType: string | false | null | undefined): boolean {
  return (
    displayType !== 'line_note' && displayType !== 'line_section' && displayType !== 'rounding'
  );
}

export interface PkLineRateInput {
  readonly saleType?: string | false | null;
  readonly salesTaxRates: readonly number[];
  readonly salesTaxTotal: number;
  readonly productListPrice: number;
  readonly quantity: number;
  readonly currencyRounding: number;
}

/**
 * The line `rate` (:219-220 and :236-244). 3rd Schedule goods (sale type
 * '23') are taxed on the printed retail price, entered tax-inclusive, so the
 * measured rate divides the tax by the retail price net of itself; with no
 * positive net price it keeps the nominal rates. Every other line joins the
 * nominal rates with ',' unless its sale type carries a fixed tag.
 */
export function pkLineRate(input: PkLineRateInput): string {
  const isThirdSchedule = input.saleType === '23';
  const netRetailPrice = input.productListPrice * input.quantity - input.salesTaxTotal;
  if (isThirdSchedule && netRetailPrice > 0) {
    return rateTag(
      roundCurrency((input.salesTaxTotal / netRetailPrice) * 100, input.currencyRounding),
    );
  }
  const override = input.saleType ? PK_SALE_TYPE_RATE_OVERRIDES[input.saleType] : undefined;
  return override || input.salesTaxRates.map(rateTag).join(',');
}

/**
 * _get_l10n_pk_edi_line_details, one line (:226-274): every field is rounded
 * with json_float_round at the currency's decimals (quantity at 4), except the
 * 3rd Schedule retail price which is the per-unit list price times quantity
 * minus the sales tax. Extra tax is an unhandled flow, so FBR gets ''.
 */
export function buildPkInvoiceLine(
  input: PkInvoiceLineInput,
  currency: PkCurrency,
): PkInvoiceLinePayload {
  const dp = currency.decimalPlaces;
  const salesTaxTotal = input.taxValues.salesTaxTotal;
  const netRetailPrice = input.productListPrice * input.quantity - salesTaxTotal;
  const isThirdSchedule = input.saleType === '23';
  // Python slices by code point, so a surrogate pair counts once.
  const description = Array.from(
    (input.name || input.productDisplayName || '').replaceAll('\n', ' '),
  );
  return {
    hsCode: formatPkHsCode(input.hsCode),
    productDescription: description.slice(0, 200).join(''),
    rate: pkLineRate({
      saleType: input.saleType,
      salesTaxRates: input.taxValues.salesTaxRates,
      salesTaxTotal,
      productListPrice: input.productListPrice,
      quantity: input.quantity,
      currencyRounding: currency.rounding,
    }),
    uoM: fbrUomLabel(input.uomCode),
    quantity: jsonFloatRound(input.quantity, 4),
    totalValues: jsonFloatRound(input.priceTotal, dp),
    valueSalesExcludingST: jsonFloatRound(input.priceSubtotal, dp),
    fixedNotifiedValueOrRetailPrice: isThirdSchedule ? jsonFloatRound(netRetailPrice, dp) : '',
    salesTaxApplicable: jsonFloatRound(salesTaxTotal, dp),
    salesTaxWithheldAtSource: jsonFloatRound(Math.abs(input.taxValues.withholdingTaxTotal), dp),
    extraTax: '',
    furtherTax: jsonFloatRound(input.taxValues.furtherTaxTotal, dp),
    sroScheduleNo: input.sroScheduleName ?? false,
    fedPayable: 0.0,
    discount: jsonFloatRound((input.priceUnit * input.quantity * (input.discount ?? 0)) / 100, dp),
    saleType: saleTypeLabel(input.saleType),
    sroItemSerialNo: input.sroItemSerialNo ?? false,
  };
}

/** _l10n_pk_edi_format_hs_code (models/account_move.py:286-289): 4 digits, a dot, then the rest. */
export function formatPkHsCode(hsCode: string | false | null | undefined): string {
  const digits = (hsCode || '').replaceAll('.', '').replaceAll(' ', '');
  return digits ? `${digits.slice(0, 4)}.${digits.slice(4)}` : '';
}

/**
 * _get_l10n_pk_edi_line_details over a line set (:226-276): the non-product
 * lines are dropped, the rest become payload items in order.
 */
export function buildPkInvoiceLines(
  lines: readonly (PkInvoiceLineInput & { readonly displayType?: string | false | null })[],
  currency: PkCurrency,
): PkInvoiceLinePayload[] {
  return lines
    .filter((line) => isPkInvoiceLine(line.displayType))
    .map((line) => buildPkInvoiceLine(line, currency));
}
