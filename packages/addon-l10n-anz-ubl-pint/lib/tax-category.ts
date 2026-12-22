// Source: odoo-old/addons/l10n_anz_ubl_pint/models/account_edi_xml_pint_anz.py:35-56
// Extends account_edi_ubl.py:136-201, ported as ublDefaultTaxCategoryGroupingKey
// in @odoo/addon-account-edi-ubl-cii.

import {
  ublDefaultTaxCategoryGroupingKey,
  type BaseLineRef,
  type TaxCategoryGroupingContext,
  type TaxCategoryGroupingKey,
  type TaxDataRef,
} from '@odoo/addon-account-edi-ubl-cii';

export interface PintAnzTaxCategoryOptions {
  /** `supplier.ref_company_ids[:1].l10n_au_is_gst_registered`, resolved by the caller. */
  readonly isGstRegistered: boolean;
}

/**
 * _ubl_default_tax_category_grouping_key override
 * (account_edi_xml_pint_anz.py:35-56): the BIS3/PINT key is kept, but a
 * supplier not registered for GST is remapped to category O (outside scope of
 * tax), and a category O with no percentage gets an explicit null percent
 * ([aligned-ibrp-o-05-aunz] forbids cbc:Percent on it).
 *
 * The returned key is a copy: Odoo mutates the dict in place. The PINT
 * cash-rounding guard (account_edi_ubl_pint.py:163-169) is not part of the
 * ported base key (see docs/diff/account-edi-ubl-cii.md), so it is not applied.
 */
export function pintAnzTaxCategoryGroupingKey(
  baseLine: BaseLineRef,
  taxData: TaxDataRef | null | undefined,
  context: TaxCategoryGroupingContext,
  options: PintAnzTaxCategoryOptions,
): TaxCategoryGroupingKey | undefined {
  const groupingKey = ublDefaultTaxCategoryGroupingKey(baseLine, taxData, context);
  if (!groupingKey) {
    return undefined;
  }
  const taxCategoryCode = options.isGstRegistered ? groupingKey.taxCategoryCode : 'O';
  const percent = taxCategoryCode === 'O' && !groupingKey.percent ? null : groupingKey.percent;
  return { ...groupingKey, taxCategoryCode, percent };
}
