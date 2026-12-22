// Source: odoo-old/addons/l10n_anz_ubl_pint/models/account_edi_xml_pint_anz.py:100-153
//
// The document node is reduced to the values the checks read, as
// account_edi_common's constraint helpers are in @odoo/addon-account-edi-ubl-cii.

import type { ConstraintDict, ConstraintValue } from '@odoo/addon-account-edi-ubl-cii';
import { floatIsZero } from '@odoo/pkg-currency/float-round';

import { ANZ_TAX_CATEGORIES } from './constants';

export interface PintTaxSubtotalRef {
  /** `cac:TaxCategory/cbc:ID/_text`, one per tax category of the subtotal. */
  readonly taxCategoryCodes: readonly (string | null | undefined)[];
  /** `cbc:TaxAmount/_text`. */
  readonly taxAmount: number | string | null | undefined;
}

export interface PintConstraintPartner {
  /** `partner.country_id.code`. */
  readonly countryCode?: string | null;
  /** The scheme of `_get_preferred_routing_identifier_vals()`, if any. */
  readonly eas?: string | null;
}

export interface PintAnzConstraintInput {
  /** The constraints returned by the parent builders. */
  readonly baseConstraints?: ConstraintDict;
  /** `document_node['cac:TaxTotal'][0]['cac:TaxSubtotal']`. */
  readonly taxSubtotals: readonly PintTaxSubtotalRef[];
  readonly supplier: PintConstraintPartner & { readonly isGstRegistered: boolean };
  readonly customer: PintConstraintPartner;
}

function taxAmountValue(taxSubtotal: PintTaxSubtotalRef): number {
  const amount = taxSubtotal.taxAmount;
  if (amount === null || amount === undefined) {
    return 0;
  }
  return typeof amount === 'number' ? amount : Number(amount);
}

/**
 * _export_invoice_constraints override (account_edi_xml_pint_anz.py:100-153):
 * the five A-NZ checks on top of the parent constraints. Tax categories must
 * be S, E, Z, G or O; an O subtotal with a non-zero amount is an error (worded
 * for GST-registered suppliers, and differently for the remapping of the
 * others); at most one O subtotal is allowed; an AU partner needs EAS 0151 and
 * an NZ partner 0088. The messages are Odoo's English source strings.
 */
export function pintAnzExportInvoiceConstraints(input: PintAnzConstraintInput): ConstraintDict {
  const constraints: Record<string, ConstraintValue> = { ...(input.baseConstraints ?? {}) };

  // Tax category must be filled on the line, with a value from ANZ categories.
  for (const taxSubtotal of input.taxSubtotals) {
    if (
      taxSubtotal.taxCategoryCodes.some(
        (code) => code === null || code === undefined || !ANZ_TAX_CATEGORIES.has(code),
      )
    ) {
      constraints['anz_vat_category_required'] =
        'You must set a tax category on each taxes of the invoice.\nValid categories are: S, E, Z, G, O';
    }
  }

  // Tax category of type "Not subject to tax" must have tax amount 0.
  let countOutsideOfScopeBreakdown = 0;
  for (const taxSubtotal of input.taxSubtotals) {
    if (taxSubtotal.taxCategoryCodes.some((code) => code !== 'O')) {
      continue;
    }
    countOutsideOfScopeBreakdown += 1;
    if (floatIsZero(taxAmountValue(taxSubtotal), { precisionDigits: 2 })) {
      continue;
    }
    if (input.supplier.isGstRegistered) {
      constraints['anz_tax_breakdown_amount'] =
        "A tax category of type 'Not subject to tax' must have tax amount set to 0";
    } else {
      constraints['anz_non_gst_supplier_tax_scope'] =
        "Suppliers not registered for GST cannot use taxes that are not zero-rated. Please ensure the tax category is set to 'O' (Services outside scope of tax) with a tax amount of 0.";
    }
  }

  // There should be at most one tax breakdown of type "Not subject to tax".
  if (countOutsideOfScopeBreakdown > 1 && input.supplier.isGstRegistered) {
    constraints['anz_duplicate_tax_breakdown'] =
      "A tax breakdown of type 'Not subject to tax' should appear at most once in the tax breakdown";
  }

  // ALIGNED-IBR-001-AUNZ and ALIGNED-IBR-002-AUNZ.
  for (const partnerType of ['supplier', 'customer'] as const) {
    const partner = input[partnerType];
    const partnerEas = partner.eas ?? undefined;
    if (partner.countryCode === 'AU' && partnerEas !== '0151') {
      constraints[`au_${partnerType}_eas_0151`] =
        'The Peppol EAS must be set to ABN (0151) if the partner country is Australia.';
    } else if (partner.countryCode === 'NZ' && partnerEas !== '0088') {
      constraints[`nz_${partnerType}_eas_0088`] =
        'The Peppol EAS must be set to EAN (0088) if the partner country is New Zealand.';
    }
  }

  return constraints;
}
