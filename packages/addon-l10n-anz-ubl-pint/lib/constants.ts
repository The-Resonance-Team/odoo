// Constants of Odoo 20's l10n_anz_ubl_pint addon.
// Source: odoo-old/addons/l10n_anz_ubl_pint/models/account_edi_xml_pint_anz.py
//   ANZ_TAX_CATEGORIES :5
//   the PINT A-NZ customization id :29 and :94
//   the Peppol billing profile id :63

/** ANZ_TAX_CATEGORIES (account_edi_xml_pint_anz.py:5): the tax categories PINT A-NZ accepts. */
export const ANZ_TAX_CATEGORIES: ReadonlySet<string> = new Set(['S', 'E', 'Z', 'G', 'O']);

/** The PINT A-NZ billing customization id (account_edi_xml_pint_anz.py:29, :94). */
export const PINT_ANZ_CUSTOMIZATION_ID = 'urn:peppol:pint:billing-1@aunz-1';

/** The Peppol billing profile id written on every ANZ document (account_edi_xml_pint_anz.py:63). */
export const PINT_ANZ_PROFILE_ID = 'urn:peppol:bis:billing';
