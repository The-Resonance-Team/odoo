// Source: odoo-old/addons/l10n_my_ubl_pint/models/account_edi_xml_pint_my.py:55-66
// and odoo-old/addons/account_edi_ubl_cii/models/account_edi_ubl.py:1517-1537
// (_ubl_get_tax_total_node).

import { FloatFmt, type NodeValue, type XmlNode } from '@odoo/addon-account-edi-ubl-cii';

/**
 * The currency record reduced to what the tax total node writes. It is a leaf
 * value of the node tree, like Odoo's currency record under `_currency`.
 */
export interface PintMyCurrency extends NodeValue {
  readonly name: string;
  readonly decimalPlaces: number;
}

/**
 * _ubl_add_tax_totals_nodes override (account_edi_xml_pint_my.py:55-66): the
 * parent builds one cac:TaxTotal per tax total grouping; when there is none
 * (an invoice without taxes) a single zero tax total is appended so the
 * document keeps the mandatory node. It is _ubl_get_tax_total_node
 * (account_edi_ubl.py:1517-1537) for a zero amount without subtotals:
 * cbc:TaxAmount formatted with the currency decimals and an empty
 * cac:TaxSubtotal list. Existing nodes are returned untouched.
 */
export function pintMyTaxTotalNodes(
  taxTotalNodes: readonly XmlNode[] | null | undefined,
  currency: PintMyCurrency,
): XmlNode[] {
  if (taxTotalNodes && taxTotalNodes.length > 0) {
    return [...taxTotalNodes];
  }
  return [
    {
      _currency: currency,
      'cbc:TaxAmount': {
        _text: new FloatFmt(0, currency.decimalPlaces).toString(),
        currencyID: currency.name,
      },
      'cac:TaxSubtotal': [],
    },
  ];
}
