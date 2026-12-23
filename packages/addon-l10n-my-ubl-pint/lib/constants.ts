// Constants of Odoo 20's l10n_my_ubl_pint addon.
// Source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py

/** The PINT MY billing customization id (account_edi_xml_pint_my.py:53, :100). */
export const PINT_MY_CUSTOMIZATION_ID = 'urn:peppol:pint:billing-1@my-1';

/**
 * The Peppol billing profile id always written on a MY document
 * (account_edi_xml_pint_my.py:105).
 */
export const PINT_MY_PROFILE_ID = 'urn:peppol:bis:billing';

/** The EDI format selection value (res_partner.py:8). */
export const PINT_MY_EDI_FORMAT = 'pint_my';

/** The PINT MY builder model name (account_move.py:12, res_partner.py:21). */
export const PINT_MY_BUILDER = 'account.edi.xml.pint_my';
