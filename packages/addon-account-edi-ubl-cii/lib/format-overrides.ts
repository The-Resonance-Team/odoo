// Pure ports of the UBL format-specific grouping overrides of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/
//   account_edi_xml_ubl_sg.py:29-44
//   account_edi_ubl_cen_en16931.py:82-93
//
// The grouping keys they refine come from ubl-base-lines.ts.

import type { TaxDataRef } from './base-line-tax';
import type { TaxCategoryGroupingKey } from './ubl-base-lines';

/**
 * _ubl_default_tax_category_grouping_key override (account_edi_xml_ubl_sg.py:29-44):
 * Singapore clears the exemption reason and uses ZR for a zero or absent tax,
 * SR otherwise.
 */
export function sgTaxCategoryGroupingKey(
  groupingKey: TaxCategoryGroupingKey | undefined,
  taxData: TaxDataRef | null | undefined,
): TaxCategoryGroupingKey | undefined {
  if (!groupingKey) {
    return undefined;
  }
  return {
    ...groupingKey,
    taxExemptionReason: null,
    taxExemptionReasonCode: null,
    taxCategoryCode: !taxData || (taxData.tax.amount ?? 0) === 0 ? 'ZR' : 'SR',
  };
}

export interface PartyTaxSchemeInput {
  /** The account.tax model has the ubl_cii_tax_category_code field. */
  readonly hasTaxCategoryCodeField: boolean;
  readonly taxCategoryCodes: readonly (string | null | undefined)[];
  /** The super implementation's result. */
  readonly superNeeded: boolean;
}

/**
 * _need_party_tax_scheme_nodes (account_edi_ubl_cen_en16931.py:82-93):
 * [BR-O-03..05] no party tax scheme when a tax is "Not subject to VAT".
 */
export function needPartyTaxSchemeNodes(input: PartyTaxSchemeInput): boolean {
  if (input.hasTaxCategoryCodeField && input.taxCategoryCodes.some((code) => code === 'O')) {
    return false;
  }
  return input.superNeeded;
}
