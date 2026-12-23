// Constants of Odoo 20's l10n_sg_ubl_pint addon.
// Source: odoo-old/addons/l10n_sg_ubl_pint/models/

/** The PINT SG billing customization id (account_edi_xml_pint_sg.py:35, :66). */
export const PINT_SG_CUSTOMIZATION_ID = 'urn:peppol:pint:billing-1@sg-1';

/**
 * The Peppol billing profile id always written on a SG document
 * (account_edi_xml_pint_sg.py:43).
 */
export const PINT_SG_PROFILE_ID = 'urn:peppol:bis:billing';

/** The EDI format selection value (res_partner.py:8). */
export const PINT_SG_EDI_FORMAT = 'pint_sg';

/**
 * The PINT SG builder model name
 * (account_edi_xml_pint_sg.py:11, account_move.py:22, res_partner.py:13).
 */
export const PINT_SG_BUILDER = 'account.edi.xml.pint_sg';

/** The module key of the Peppol document types (res_company.py:10). */
export const PINT_SG_PEPPOL_MODULE = 'l10n_sg_ubl_pint';
