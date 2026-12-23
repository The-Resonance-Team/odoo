// Singapore GST category sets of Odoo 20's l10n_sg_ubl_pint.
// Source: odoo-old/addons/l10n_sg_ubl_pint/models/account_edi_xml_pint_sg.py:6-7
// and the constraint checks at :76-86.

/**
 * SG_TAX_CATEGORIES (account_edi_xml_pint_sg.py:6): the GST category codes
 * accepted on an invoice tax.
 */
export const SG_TAX_CATEGORIES: ReadonlySet<string> = new Set([
  'SR',
  'SRCA-S',
  'SRCA-C',
  'SROVR-RS',
  'SRRC',
  'SROVR-LVG',
  'SRLVG',
  'ZR',
  'ES33',
  'ESN33',
  'DS',
  'OS',
  'NG',
  'NA',
]);

/**
 * SG_GST_CODES_REQUIRING_ADDRESS (account_edi_xml_pint_sg.py:7): GST category
 * codes whose invoice must contain the seller address line and post code.
 */
export const SG_GST_CODES_REQUIRING_ADDRESS: ReadonlySet<string> = new Set([
  'SR',
  'SRCA-S',
  'SRCA-C',
  'ZR',
  'SRRC',
  'SROVR-RS',
  'SROVR-LVG',
  'SRLVG',
  'NA',
]);

/**
 * `tax_category_node['cbc:ID']['_text'] not in SG_TAX_CATEGORIES`
 * (account_edi_xml_pint_sg.py:76): a missing category is not a SG one.
 */
export function isSgTaxCategory(code: string | null | undefined): boolean {
  return typeof code === 'string' && SG_TAX_CATEGORIES.has(code);
}

/**
 * The address requirement of account_edi_xml_pint_sg.py:82-86: the seller
 * street line and post code are required for these GST codes.
 */
export function sgRequiresSellerAddress(code: string | null | undefined): boolean {
  return typeof code === 'string' && SG_GST_CODES_REQUIRING_ADDRESS.has(code);
}
