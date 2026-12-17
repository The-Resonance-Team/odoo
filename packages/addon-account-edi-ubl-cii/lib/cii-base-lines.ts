// Pure ports of the CII base-line helpers of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_cii.py
//   _cii_get_default_tax_grouping_key               :71-112
//   _cii_get_default_applicable_trade_tax_grouping_key :114-127
//   _cii_extract_cash_rounding_lines                :153-161
//   _cii_extract_early_pay_discount_lines           :163-175
//   _cii_is_vat_void                               :476-479

import {
  isExciseTax,
  isRecyclingContributionTax,
  type BaseLineRef,
  type TaxDataRef,
} from './base-line-tax';
import { isIdentifierVoid } from './vat';
import {
  getTaxCategoryCode,
  getTaxExemptionReason,
  type PartnerTaxRef,
  type TaxCategoryCode,
} from './tax-category';

export interface CiiGroupingContext {
  /** The customer's commercial partner. */
  readonly customer: PartnerTaxRef;
  readonly supplier: PartnerTaxRef;
  /** `_get_belgian_cocontractant_note(customer, supplier)` resolved by the caller. */
  readonly belgianCocontractantNote?: string;
  /** Currency identity kept in the key like Odoo's currency record. */
  readonly currency?: unknown;
}

export interface CiiTaxGroupingKey {
  readonly taxCategoryCode: TaxCategoryCode;
  readonly taxExemptionReasonCode: string | null;
  readonly taxExemptionReason: string | null;
  readonly percent: number | null;
  readonly schemeId: 'VAT';
  readonly isWithholding: boolean;
  readonly currency?: unknown;
}

/**
 * _cii_get_default_tax_grouping_key (account_edi_cii.py:71-112): the CII
 * scheme is always VAT. A non-percentage, recycling or excise tax has no key;
 * the percentage is none for category O and 0 for a negative factor; a
 * negative tax amount is a withholding. Without tax data the key describes a
 * 0% exempt tax.
 */
export function ciiGetDefaultTaxGroupingKey(
  _baseLine: BaseLineRef,
  taxData: TaxDataRef | null | undefined,
  context: CiiGroupingContext,
): CiiTaxGroupingKey | undefined {
  if (
    taxData &&
    (taxData.tax.amountType !== 'percent' ||
      isRecyclingContributionTax(taxData) ||
      isExciseTax(taxData))
  ) {
    return undefined;
  }
  if (taxData) {
    const tax = taxData.tax;
    const taxCategoryCode = getTaxCategoryCode(context.customer, context.supplier, tax);
    return {
      taxCategoryCode,
      ...getTaxExemptionReason({
        customer: context.customer,
        supplier: context.supplier,
        tax,
        belgianCocontractantNote: context.belgianCocontractantNote,
      }),
      percent: taxCategoryCode === 'O' ? null : tax.hasNegativeFactor ? 0 : (tax.amount ?? 0),
      schemeId: 'VAT',
      isWithholding: (tax.amount ?? 0) < 0,
      currency: context.currency,
    };
  }
  return {
    taxCategoryCode: getTaxCategoryCode(context.customer, context.supplier, null),
    ...getTaxExemptionReason({ customer: context.customer, supplier: context.supplier, tax: null }),
    percent: 0,
    schemeId: 'VAT',
    isWithholding: false,
    currency: context.currency,
  };
}

/**
 * _cii_get_default_applicable_trade_tax_grouping_key (account_edi_cii.py:114-127):
 * the default key, dropped for a withholding tax.
 */
export function ciiGetDefaultApplicableTradeTaxGroupingKey(
  baseLine: BaseLineRef,
  taxData: TaxDataRef | null | undefined,
  context: CiiGroupingContext,
): CiiTaxGroupingKey | undefined {
  const taxGroupingKey = ciiGetDefaultTaxGroupingKey(baseLine, taxData, context);
  if (!taxGroupingKey || taxGroupingKey.isWithholding) {
    return undefined;
  }
  return taxGroupingKey;
}

/**
 * _cii_extract_cash_rounding_lines (account_edi_cii.py:153-161): cash
 * rounding lines leave the base lines for their own list.
 */
export function ciiExtractCashRoundingLines<T extends BaseLineRef>(
  baseLines: readonly T[],
): { readonly baseLines: T[]; readonly cashRoundingBaseLines: T[] } {
  return {
    baseLines: baseLines.filter((baseLine) => baseLine.specialType !== 'cash_rounding'),
    cashRoundingBaseLines: baseLines.filter((baseLine) => baseLine.specialType === 'cash_rounding'),
  };
}

/**
 * _cii_extract_early_pay_discount_lines (account_edi_cii.py:163-175): early
 * payment discount lines leave the base lines for their own list.
 */
export function ciiExtractEarlyPayDiscountLines<T extends BaseLineRef>(
  baseLines: readonly T[],
): { readonly baseLines: T[]; readonly earlyPaymentDiscountLines: T[] } {
  return {
    baseLines: baseLines.filter((baseLine) => baseLine.specialType !== 'early_payment'),
    earlyPaymentDiscountLines: baseLines.filter(
      (baseLine) => baseLine.specialType === 'early_payment',
    ),
  };
}

/**
 * _cii_is_vat_void (account_edi_cii.py:476-479): one of the conventional
 * "not subject to VAT" placeholders, as opposed to a real or missing VAT
 * number.
 */
export function ciiIsVatVoid(vat: string | null | undefined): boolean {
  return isIdentifierVoid(vat);
}
