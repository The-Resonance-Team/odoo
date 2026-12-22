// Port of the Chorus Pro invoice-export constraints of Odoo 20.
// Source: odoo-old/addons/l10n_fr_facturx_chorus_pro/models/account_edi_xml_ubl_bis3.py:12-23
//
// Odoo extends the UBL BIS3 constraint dict returned by account_edi_ubl_cii.
// The base constraints are an input here, and Odoo recordsets are reduced to
// the partner values the extension reads.

import { isCustomerBehindChorusPro } from '@odoo/addon-account-edi-ubl-cii';

import { isFranceCountryCode } from './france';
import { type ChorusProPartnerRef, getAdditionalIdentifier } from './partner';

/**
 * The exact English messages Odoo adds under its constraint keys
 * (account_edi_xml_ubl_bis3.py:17,20,22). Odoo wraps them in `_` for
 * translation; the port returns the source English text and lets the caller
 * translate.
 */
export const CHORUS_PRO_CONSTRAINT_MESSAGES = {
  chorus_customer:
    'The Company Registry (Siret) of the final recipient is mandatory for the customer when invoicing through Chorus Pro.',
  chorus_supplier_fr:
    'The Company Registry (Siret) is mandatory for french suppliers when invoicing through Chorus Pro.',
  chorus_supplier_not_fr:
    'The VAT is mandatory for non-french suppliers when invoicing through Chorus Pro.',
} as const;

export interface ChorusProConstraintsInput {
  /** vals['customer'].commercial_partner_id (account_edi_xml_ubl_bis3.py:14). */
  readonly customer: ChorusProPartnerRef;
  /** vals['supplier'] (account_edi_xml_ubl_bis3.py:14). */
  readonly supplier: ChorusProPartnerRef;
}

/**
 * _export_invoice_constraints (account_edi_xml_ubl_bis3.py:12-23): when the
 * customer is behind Chorus Pro, the customer needs a SIRET, a French
 * supplier needs a SIRET and a non-French supplier needs a VAT. Existing
 * constraints are kept; Odoo mutates the dict returned by super, the port
 * returns a new one.
 */
export function chorusProExportInvoiceConstraints(
  constraints: Readonly<Record<string, string>>,
  input: ChorusProConstraintsInput,
): Record<string, string> {
  const result: Record<string, string> = { ...constraints };
  const { customer, supplier } = input;
  if (!isCustomerBehindChorusPro(customer)) {
    return result;
  }
  if (!getAdditionalIdentifier(customer.additionalIdentifiers, 'FR_SIRET')) {
    result.chorus_customer = CHORUS_PRO_CONSTRAINT_MESSAGES.chorus_customer;
  }
  if (
    isFranceCountryCode(supplier.countryCode) &&
    !getAdditionalIdentifier(supplier.additionalIdentifiers, 'FR_SIRET')
  ) {
    result.chorus_supplier_fr = CHORUS_PRO_CONSTRAINT_MESSAGES.chorus_supplier_fr;
  }
  if (!isFranceCountryCode(supplier.countryCode) && !supplier.vat) {
    result.chorus_supplier_not_fr = CHORUS_PRO_CONSTRAINT_MESSAGES.chorus_supplier_not_fr;
  }
  return result;
}
