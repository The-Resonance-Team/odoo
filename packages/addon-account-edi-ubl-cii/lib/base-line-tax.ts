// Pure ports of the UBL/CII base-line tax predicates of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_ubl.py
//   _ubl_is_recycling_contribution_tax :52-62
//   _ubl_is_excise_tax                :64-74
//   _ubl_is_reverse_charge_tax        :76-86
//   _ubl_is_early_payment_base_line   :88-94
//   _ubl_is_global_discount_base_line :96-102
//   _ubl_is_cash_rounding_base_line   :104-110
// and account_edi_cii.py
//   _cii_is_recycling_contribution_tax :129-139
//   _cii_is_excise_tax                :141-151
//
// The UBL and CII versions of the recycling/excise predicates are identical,
// so one function serves both and the ledger maps both methods to it.

import type { TaxRef } from './tax-category';

export interface TaxDataRef {
  readonly tax: TaxRef;
}

export interface BaseLineRef {
  readonly specialType?: string | null;
}

/**
 * _ubl_is_recycling_contribution_tax (account_edi_ubl.py:52-62) and
 * _cii_is_recycling_contribution_tax (account_edi_cii.py:129-139): a fixed
 * tax included in the base amount is a recycling contribution.
 */
export function isRecyclingContributionTax(taxData: TaxDataRef | null | undefined): boolean {
  if (!taxData) {
    return false;
  }
  return taxData.tax.amountType === 'fixed' && Boolean(taxData.tax.includeBaseAmount);
}

/**
 * _ubl_is_excise_tax (account_edi_ubl.py:64-74) and _cii_is_excise_tax
 * (account_edi_cii.py:141-151): a code tax included in the base amount is an
 * excise.
 */
export function isExciseTax(taxData: TaxDataRef | null | undefined): boolean {
  if (!taxData) {
    return false;
  }
  return taxData.tax.amountType === 'code' && Boolean(taxData.tax.includeBaseAmount);
}

/**
 * _ubl_is_reverse_charge_tax (account_edi_ubl.py:76-86): a percentage tax
 * with a negative factor is an intracommunity reverse-charge purchase tax.
 */
export function isReverseChargeTax(taxData: TaxDataRef | null | undefined): boolean {
  if (!taxData) {
    return false;
  }
  return taxData.tax.amountType === 'percent' && Boolean(taxData.tax.hasNegativeFactor);
}

/** _ubl_is_early_payment_base_line (account_edi_ubl.py:88-94). */
export function isEarlyPaymentBaseLine(baseLine: BaseLineRef): boolean {
  return baseLine.specialType === 'early_payment';
}

/** _ubl_is_global_discount_base_line (account_edi_ubl.py:96-102). */
export function isGlobalDiscountBaseLine(baseLine: BaseLineRef): boolean {
  return baseLine.specialType === 'global_discount';
}

/** _ubl_is_cash_rounding_base_line (account_edi_ubl.py:104-110). */
export function isCashRoundingBaseLine(baseLine: BaseLineRef): boolean {
  return baseLine.specialType === 'cash_rounding';
}
