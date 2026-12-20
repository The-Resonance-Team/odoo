// Norway-specific UBL/EHF export decisions that l10n_no pulls in through
// account_edi_ubl_cii.
//
// Sources:
//   odoo-old/addons/account_edi_ubl_cii/models/account_edi_ubl_pint.py:241-249
//   odoo-old/addons/account_edi_ubl_cii/models/account_edi_xml_ubl_bis3.py:378-387
//   odoo-old/addons/account_edi_ubl_cii/tools/partner_identifiers.py:89-92
// The XML writers, the constraint flattening and the invoice export pipeline
// are not ported; these are the pure decisions they make for Norway.
import { isValidMva } from './identifiers';

/** One UBL PartyTaxScheme node as Odoo's dict-based UBL builder represents it. */
export interface NorwayUblPartyTaxSchemeNode {
  readonly 'cbc:CompanyID': { readonly _text: string };
  readonly 'cac:TaxScheme': { readonly 'cbc:ID': { readonly _text: string } };
}

/**
 * _ubl_add_accounting_supplier_party_tax_scheme_nodes NO branch
 * (account_edi_ubl_pint.py:241-249): a Norwegian supplier appends the
 * "Foretaksregisteret" TAX node required by NO-R-002. Any other country gets
 * nothing from this decision (SE's F-skatt marker is a different branch).
 */
export function norwaySupplierTaxSchemeNode(
  countryCode: string | null | undefined,
): NorwayUblPartyTaxSchemeNode | null {
  if (countryCode !== 'NO') return null;
  return {
    'cbc:CompanyID': { _text: 'Foretaksregisteret' },
    'cac:TaxScheme': { 'cbc:ID': { _text: 'TAX' } },
  };
}

/** The English source of Odoo's translated NO-R-001 message. */
export const NO_R_001_MESSAGE =
  'The VAT number of the supplier does not seem to be valid. It should be of the form: NO179728982MVA.';

/**
 * _invoice_constraints_peppol_en16931_ubl NO branch
 * (account_edi_xml_ubl_bis3.py:378-387): for a Norwegian supplier the
 * PartyTaxScheme CompanyID must be mva-valid, 14 characters, start with NO and
 * end with MVA. Odoo stores the (possibly empty) message under 'no_r_001'; no
 * other country gets that key. The translation call is not ported, so the
 * English source string is returned.
 */
export function norwaySupplierVatConstraint(
  supplierCountryCode: string | null | undefined,
  companyId: string | null | undefined,
): Readonly<Record<string, string>> {
  if (supplierCountryCode !== 'NO') return {};
  const vat = companyId ?? '';
  const invalid =
    !isValidMva(vat) || vat.length !== 14 || !vat.startsWith('NO') || !vat.endsWith('MVA');
  return { no_r_001: invalid ? NO_R_001_MESSAGE : '' };
}
