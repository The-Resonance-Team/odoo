// Pure port of the UBL/CII tax category and exemption decisions of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/account_edi_common.py
//   TAX_EXEMPTION_MAPPING                 :28-124
//   GST_COUNTRY_CODES                    :126-129
//   _get_tax_category_code               :306-364
//   _get_tax_exemption_reason            :366-408
// and odoo-old/addons/account_edi_ubl_cii/models/account_tax.py
//   _compute_ubl_cii_requires_exemption_reason :133-136
//   _onchange_ubl_cii_tax_category_code        :138-143
//
// The Belgian cocontractant note needs the fiscal position of an invoice; it
// is an input here, resolved by the caller. The tax category selection lists
// themselves are storage and stay in the database.

// The EEA country codes of odoo-old/odoo/addons/base/models/res_country.py:30-37.
export const EUROPEAN_ECONOMIC_AREA_COUNTRY_CODES: ReadonlySet<string> = new Set([
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
  'IS',
  'LI',
  'NO',
]);

// GST_COUNTRY_CODES (account_edi_common.py:126-129).
export const GST_COUNTRY_CODES: ReadonlySet<string> = new Set([
  'AU',
  'NZ',
  'IN',
  'SG',
  'MY',
  'PK',
  'BD',
  'LK',
  'NP',
  'BT',
  'PG',
  'SA',
  'AG',
  'BS',
  'BB',
  'DM',
  'GD',
  'JM',
  'KN',
  'LC',
  'VC',
  'TT',
]);

import { TAX_EXEMPTION_MAPPING } from './tax-exemption-mapping';

export interface PartnerTaxRef {
  readonly countryCode?: string | null;
  readonly zip?: string | null;
  readonly hasVat?: boolean;
}

export interface TaxRef {
  readonly amountType?: string;
  readonly amount?: number;
  readonly hasNegativeFactor?: boolean;
  readonly includeBaseAmount?: boolean;
  readonly ublCiiTaxCategoryCode?: string | null;
  readonly ublCiiTaxExemptionReason?: string | null;
  readonly ublCiiTaxExemptionReasonCode?: string | null;
  readonly ublCiiRequiresExemptionReason?: boolean;
}

export type TaxCategoryCode =
  | 'AE'
  | 'E'
  | 'S'
  | 'Z'
  | 'G'
  | 'O'
  | 'K'
  | 'L'
  | 'M'
  | 'B'
  // Singapore GST category codes, used by the SG builder override.
  | 'ZR'
  | 'SR';

function countryOf(partner: PartnerTaxRef): string | null {
  return partner.countryCode ?? null;
}

/**
 * _get_tax_category_code (account_edi_common.py:306-364): the tax's own code
 * wins; otherwise the customer's Spanish Canary/Ceuta zip selects IGIC or
 * IPSI, a domestic tax is standard, exempt or reverse charge, and a foreign
 * tax follows the EEA and VAT rules. No tax is exempt.
 */
export function getTaxCategoryCode(
  customer: PartnerTaxRef,
  supplier: PartnerTaxRef,
  tax: TaxRef | null,
): TaxCategoryCode {
  if (!tax) {
    return 'E';
  }
  if (tax.ublCiiTaxCategoryCode) {
    return tax.ublCiiTaxCategoryCode as TaxCategoryCode;
  }
  const customerCountry = countryOf(customer);
  const supplierCountry = countryOf(supplier);
  if (customerCountry === 'ES' && customer.zip) {
    const zipPrefix = customer.zip.slice(0, 2);
    if (zipPrefix === '35' || zipPrefix === '38') {
      return 'L';
    }
    if (zipPrefix === '51' || zipPrefix === '52') {
      return 'M';
    }
  }
  const amount = tax.amount ?? 0;
  if (supplierCountry === customerCountry) {
    if (amount === 0) {
      return 'E';
    }
    if (tax.hasNegativeFactor) {
      return 'AE';
    }
    return 'S';
  }
  const supplierInEea =
    supplierCountry !== null && EUROPEAN_ECONOMIC_AREA_COUNTRY_CODES.has(supplierCountry);
  const customerInEea =
    customerCountry !== null && EUROPEAN_ECONOMIC_AREA_COUNTRY_CODES.has(customerCountry);
  if ((supplierInEea || customerInEea) && supplier.hasVat) {
    if (amount !== 0 && !tax.hasNegativeFactor) {
      return 'S';
    }
    if (supplierInEea && customerInEea) {
      return 'K';
    }
    return 'G';
  }
  return amount !== 0 ? 'S' : 'E';
}

export interface TaxExemptionReason {
  readonly taxExemptionReasonCode: string | null;
  readonly taxExemptionReason: string | null;
}

export interface TaxExemptionInput {
  readonly customer: PartnerTaxRef;
  readonly supplier: PartnerTaxRef;
  readonly tax: TaxRef | null;
  /** `_get_belgian_cocontractant_note(customer, supplier)` resolved by the caller. */
  readonly belgianCocontractantNote?: string;
}

/**
 * _get_tax_exemption_reason (account_edi_common.py:366-408): an explicit code
 * and reason on the tax win; a zero tax on a co-contractant invoice uses the
 * reverse-charge note; an explicit code alone maps through the VATEX table.
 * Otherwise the category code gives the default reason for E, G and K.
 */
export function getTaxExemptionReason(input: TaxExemptionInput): TaxExemptionReason {
  const { customer, supplier, tax } = input;
  if (tax && tax.ublCiiTaxExemptionReasonCode && tax.ublCiiTaxExemptionReason) {
    return {
      taxExemptionReasonCode: tax.ublCiiTaxExemptionReasonCode,
      taxExemptionReason: tax.ublCiiTaxExemptionReason,
    };
  }
  const belgianNote = input.belgianCocontractantNote ?? '';
  if (tax && !(tax.amount ?? 0) && belgianNote) {
    return { taxExemptionReasonCode: 'VATEX-EU-AE', taxExemptionReason: belgianNote };
  }
  if (tax && tax.ublCiiTaxExemptionReasonCode) {
    const code = tax.ublCiiTaxExemptionReasonCode;
    return {
      taxExemptionReasonCode: code,
      taxExemptionReason:
        TAX_EXEMPTION_MAPPING[code] ??
        (tax.ublCiiRequiresExemptionReason ? 'Exempt from tax' : null),
    };
  }
  const taxCategoryCode = getTaxCategoryCode(customer, supplier, tax);
  let taxExemptionReason: string | null = null;
  let taxExemptionReasonCode: string | null = null;
  if (!tax || taxCategoryCode === 'E') {
    taxExemptionReason = 'Exempt from tax';
  } else if (taxCategoryCode === 'G') {
    taxExemptionReason = 'Export outside the EU';
    taxExemptionReasonCode = 'VATEX-EU-G';
  } else if (taxCategoryCode === 'K') {
    taxExemptionReason = 'Intra-Community supply';
    taxExemptionReasonCode = 'VATEX-EU-IC';
  }
  return { taxExemptionReason, taxExemptionReasonCode };
}

/**
 * _compute_ubl_cii_requires_exemption_reason (account_tax.py:133-136): the
 * categories AE, E, G, O and K require an exemption reason.
 */
export function computeRequiresExemptionReason(categoryCode: string | null | undefined): boolean {
  return (
    categoryCode !== null &&
    categoryCode !== undefined &&
    ['AE', 'E', 'G', 'O', 'K'].includes(categoryCode)
  );
}

/**
 * _onchange_ubl_cii_tax_category_code (account_tax.py:138-143): when the
 * category no longer requires an exemption reason, both exemption fields are
 * cleared; the onchange write is the caller's.
 */
export function clearExemptionWhenNotRequired(tax: TaxRef): {
  readonly ublCiiTaxExemptionReason?: false;
  readonly ublCiiTaxExemptionReasonCode?: false;
} {
  if (computeRequiresExemptionReason(tax.ublCiiTaxCategoryCode)) {
    return {};
  }
  return { ublCiiTaxExemptionReason: false, ublCiiTaxExemptionReasonCode: false };
}
