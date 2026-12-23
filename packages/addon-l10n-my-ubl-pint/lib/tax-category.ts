// Source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py:23-49
// Extends account_edi_ubl.py:136-201, ported as ublDefaultTaxCategoryGroupingKey
// in @odoo/addon-account-edi-ubl-cii.

import {
  ublDefaultTaxCategoryGroupingKey,
  type BaseLineRef,
  type PartnerTaxRef,
  type TaxCategoryCode,
  type TaxCategoryGroupingContext,
  type TaxCategoryGroupingKey,
  type TaxDataRef,
  type TaxRef,
} from '@odoo/addon-account-edi-ubl-cii';

/** The tax fields the MY override reads in addition to the base ones. */
export interface PintMyTaxRef extends TaxRef {
  /** `tax_scope` ('service' or 'consu'). */
  readonly taxScope?: string | null;
}

export interface PintMyTaxDataRef extends Omit<TaxDataRef, 'tax'> {
  readonly tax: PintMyTaxRef;
}

export interface PintMySupplierRef extends PartnerTaxRef {
  /** `commercial_partner.sst_registration_number`. */
  readonly sstRegistrationNumber?: string | null;
}

export interface PintMyTaxCategoryContext extends Omit<TaxCategoryGroupingContext, 'supplier'> {
  readonly supplier: PintMySupplierRef;
}

/** The base codes plus the Malaysian sales (SA) and service (SE) tax codes. */
export type PintMyTaxCategoryCode = TaxCategoryCode | 'SA' | 'SE';

export interface PintMyTaxCategoryGroupingKey extends Omit<
  TaxCategoryGroupingKey,
  'taxCategoryCode'
> {
  readonly taxCategoryCode: PintMyTaxCategoryCode;
}

/**
 * _ubl_default_tax_category_grouping_key override
 * (account_edi_xml_pint_my.py:23-49): without tax data there is no key at all
 * (Odoo returns before the parent). Otherwise the BIS3/PINT key is kept and
 * its category is rewritten from the supplier's SST registration:
 * - no SST number: O (outside scope of tax), as the business may not charge
 *   sales, service or tourism tax;
 * - a non-zero tax: SE for a service tax, SA otherwise;
 * - a zero tax: E.
 * The scheme is always VAT ([aligned-ibrp-047]).
 *
 * The returned key is a copy: Odoo mutates the dict in place.
 */
export function pintMyTaxCategoryGroupingKey(
  baseLine: BaseLineRef,
  taxData: PintMyTaxDataRef | null | undefined,
  context: PintMyTaxCategoryContext,
): PintMyTaxCategoryGroupingKey | undefined {
  if (!taxData) {
    return undefined;
  }
  const groupingKey = ublDefaultTaxCategoryGroupingKey(baseLine, taxData, context);
  if (!groupingKey) {
    return undefined;
  }
  let taxCategoryCode: PintMyTaxCategoryCode;
  if (!context.supplier.sstRegistrationNumber) {
    taxCategoryCode = 'O';
  } else if ((taxData.tax.amount ?? 0) !== 0) {
    taxCategoryCode = taxData.tax.taxScope === 'service' ? 'SE' : 'SA';
  } else {
    taxCategoryCode = 'E';
  }
  return { ...groupingKey, taxCategoryCode, schemeId: 'VAT' };
}
