// Pure ports of the UBL base-line and grouping-key helpers of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_ubl.py
//   _ubl_should_export_early_payment_discount_as_line        :112-118
//   _ubl_should_export_global_discount_as_line               :120-126
//   _ubl_should_export_cash_rounding_as_line                 :128-134
//   _ubl_default_tax_category_grouping_key                  :136-201
//   _ubl_default_tax_subtotal_tax_category_grouping_key     :203-211
//   _ubl_default_tax_subtotal_grouping_key                  :213-221
//   _ubl_default_tax_total_grouping_key                     :223-234
//   _ubl_default_allowance_charge_early_payment_grouping_key :236-257
//   _ubl_default_allowance_charge_global_discount_grouping_key :259-274
//   _ubl_default_payable_amount_tax_withholding_grouping_key :276-290
//   _ubl_default_base_line_item_classified_tax_category_grouping_key :292-304
//   _ubl_turn_base_lines_price_unit_as_always_positive      :306-314
//
// Grouping keys are plain objects; Odoo's frozendict/recordset values become
// caller-supplied identities. The function Odoo mutates returns a copy.

import {
  isEarlyPaymentBaseLine,
  isExciseTax,
  isGlobalDiscountBaseLine,
  isRecyclingContributionTax,
  isReverseChargeTax,
  type BaseLineRef,
  type TaxDataRef,
} from './base-line-tax';
import {
  GST_COUNTRY_CODES,
  getTaxCategoryCode,
  getTaxExemptionReason,
  type PartnerTaxRef,
  type TaxCategoryCode,
} from './tax-category';

export interface TaxCategoryGroupingContext {
  /** The customer's commercial partner. */
  readonly customer: PartnerTaxRef;
  readonly supplier: PartnerTaxRef;
  /** `_get_belgian_cocontractant_note(customer, supplier)` resolved by the caller. */
  readonly belgianCocontractantNote?: string;
  /** Currency identity kept in the key like Odoo's currency record. */
  readonly currency?: unknown;
}

export interface TaxCategoryGroupingKey {
  readonly taxCategoryCode: TaxCategoryCode;
  readonly taxExemptionReasonCode: string | null;
  readonly taxExemptionReason: string | null;
  readonly percent: number | null;
  readonly schemeId: 'VAT' | 'GST';
  readonly isWithholding: boolean;
  readonly currency?: unknown;
}

/**
 * _ubl_default_tax_category_grouping_key (account_edi_ubl.py:136-201): a
 * non-percentage, recycling or excise tax has no category key. The scheme is
 * GST in GST countries. A reverse-charge tax is reported as a 0% tax from the
 * seller's side; otherwise the tax percentage is kept (none for category O,
 * 0 for a negative factor) and a negative amount is a withholding. Without tax
 * data the key describes a 0% exempt tax.
 */
export function ublDefaultTaxCategoryGroupingKey(
  _baseLine: BaseLineRef,
  taxData: TaxDataRef | null | undefined,
  context: TaxCategoryGroupingContext,
): TaxCategoryGroupingKey | undefined {
  if (
    taxData &&
    (taxData.tax.amountType !== 'percent' ||
      isRecyclingContributionTax(taxData) ||
      isExciseTax(taxData))
  ) {
    return undefined;
  }
  const schemeId =
    context.supplier.countryCode && GST_COUNTRY_CODES.has(context.supplier.countryCode)
      ? 'GST'
      : 'VAT';
  if (isReverseChargeTax(taxData) && taxData) {
    const tax = taxData.tax;
    return {
      taxCategoryCode: getTaxCategoryCode(context.customer, context.supplier, tax),
      ...getTaxExemptionReason({ customer: context.customer, supplier: context.supplier, tax }),
      percent: 0,
      schemeId,
      isWithholding: false,
      currency: context.currency,
    };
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
      schemeId,
      isWithholding: (tax.amount ?? 0) < 0,
      currency: context.currency,
    };
  }
  return {
    taxCategoryCode: getTaxCategoryCode(context.customer, context.supplier, null),
    ...getTaxExemptionReason({ customer: context.customer, supplier: context.supplier, tax: null }),
    percent: 0,
    schemeId,
    isWithholding: false,
    currency: context.currency,
  };
}

/** _ubl_default_tax_subtotal_tax_category_grouping_key (account_edi_ubl.py:203-211). */
export function ublDefaultTaxSubtotalTaxCategoryGroupingKey(
  taxGroupingKey: TaxCategoryGroupingKey,
): TaxCategoryGroupingKey {
  return { ...taxGroupingKey };
}

/** _ubl_default_tax_subtotal_grouping_key (account_edi_ubl.py:213-221). */
export function ublDefaultTaxSubtotalGroupingKey(
  taxCategoryGroupingKey: TaxCategoryGroupingKey,
): TaxCategoryGroupingKey {
  return { ...taxCategoryGroupingKey };
}

export interface TaxTotalGroupingKey {
  readonly isWithholding: boolean;
  readonly currency?: unknown;
}

/** _ubl_default_tax_total_grouping_key (account_edi_ubl.py:223-234). */
export function ublDefaultTaxTotalGroupingKey(
  taxSubtotalGroupingKey: TaxCategoryGroupingKey,
): TaxTotalGroupingKey {
  return {
    isWithholding: taxSubtotalGroupingKey.isWithholding,
    currency: taxSubtotalGroupingKey.currency,
  };
}

/**
 * _ubl_default_allowance_charge_early_payment_grouping_key
 * (account_edi_ubl.py:236-257): only an early-payment base line, with a
 * non-withholding key; an exempt key with a real tax loses its exemption
 * reason so positive and negative lines are not grouped together.
 */
export function ublDefaultAllowanceChargeEarlyPaymentGroupingKey(
  baseLine: BaseLineRef,
  taxData: TaxDataRef | null | undefined,
  context: TaxCategoryGroupingContext,
): TaxCategoryGroupingKey | undefined {
  if (!isEarlyPaymentBaseLine(baseLine)) {
    return undefined;
  }
  const taxGroupingKey = ublDefaultTaxCategoryGroupingKey(baseLine, taxData, context);
  if (!taxGroupingKey || taxGroupingKey.isWithholding) {
    return undefined;
  }
  if (taxGroupingKey.taxCategoryCode === 'E' && taxData?.tax) {
    return { ...taxGroupingKey, taxExemptionReason: null };
  }
  return taxGroupingKey;
}

/**
 * _ubl_default_allowance_charge_global_discount_grouping_key
 * (account_edi_ubl.py:259-274).
 */
export function ublDefaultAllowanceChargeGlobalDiscountGroupingKey(
  baseLine: BaseLineRef,
  taxData: TaxDataRef | null | undefined,
  context: TaxCategoryGroupingContext,
): TaxCategoryGroupingKey | undefined {
  if (!isGlobalDiscountBaseLine(baseLine)) {
    return undefined;
  }
  const taxGroupingKey = ublDefaultTaxCategoryGroupingKey(baseLine, taxData, context);
  if (!taxGroupingKey || taxGroupingKey.isWithholding) {
    return undefined;
  }
  return taxGroupingKey;
}

/**
 * _ubl_default_payable_amount_tax_withholding_grouping_key
 * (account_edi_ubl.py:276-290): the withholding flag of the category key.
 */
export function ublDefaultPayableAmountTaxWithholdingGroupingKey(
  baseLine: BaseLineRef,
  taxData: TaxDataRef | null | undefined,
  context: TaxCategoryGroupingContext,
): boolean | undefined {
  if (!taxData) {
    return undefined;
  }
  const taxGroupingKey = ublDefaultTaxCategoryGroupingKey(baseLine, taxData, context);
  if (!taxGroupingKey) {
    return undefined;
  }
  return taxGroupingKey.isWithholding;
}

/**
 * _ubl_default_base_line_item_classified_tax_category_grouping_key
 * (account_edi_ubl.py:292-304).
 */
export function ublDefaultBaseLineItemClassifiedTaxCategoryGroupingKey(
  baseLine: BaseLineRef,
  taxData: TaxDataRef | null | undefined,
  context: TaxCategoryGroupingContext,
): TaxCategoryGroupingKey | undefined {
  const taxGroupingKey = ublDefaultTaxCategoryGroupingKey(baseLine, taxData, context);
  if (!taxGroupingKey || taxGroupingKey.isWithholding) {
    return undefined;
  }
  return taxGroupingKey;
}

export type SpecialLineKind = 'early_payment' | 'global_discount' | 'cash_rounding';

export type UblBuilderFamily = 'ubl' | 'pint' | 'cen_en16931';

/**
 * _ubl_should_export_early_payment_discount_as_line (account_edi_ubl.py:112-118)
 * and the two sibling flags (:120-134): the base UBL builder exports every
 * special line as a line. PINT (account_edi_ubl_pint.py:151-161) and
 * CEN-EN16931 (account_edi_ubl_cen_en16931.py:70-80) export none of them as
 * lines, keeping them as allowances/charges or in PayableRoundingAmount.
 */
export function ublShouldExportAsLine(_kind: SpecialLineKind, family: UblBuilderFamily): boolean {
  return family === 'ubl';
}

export interface PriceUnitBaseLine {
  readonly quantity: number;
  readonly priceUnit: number;
}

/** _ubl_turn_base_lines_price_unit_as_always_positive (account_edi_ubl.py:306-314). */
export function ublTurnBaseLinesPriceUnitAsAlwaysPositive<T extends PriceUnitBaseLine>(
  baseLines: readonly T[],
): T[] {
  return baseLines.map((baseLine) =>
    baseLine.priceUnit < 0
      ? { ...baseLine, quantity: -baseLine.quantity, priceUnit: -baseLine.priceUnit }
      : baseLine,
  );
}
