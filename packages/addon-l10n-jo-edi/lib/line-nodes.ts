// Pure port of the Jordan UBL 2.1 line nodes.
// Source: odoo-old/addons/l10n_jo_edi/models/account_edi_xml_ubl_21_jo.py
// (Odoo 20 @ 67611077d3ee) on top of
// odoo-old/addons/account_edi_ubl_cii/models/account_edi_xml_ubl_20.py.

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import { joFormatFloat, joTaxCategoryNode } from './ubl';
import type { JoTaxGroupingKey } from './types';

/**
 * _get_tax_subtotal_node (account_edi_xml_ubl_21_jo.py:345-348 with
 * account_edi_xml_ubl_20.py:754-771): the base subtotal without its Percent.
 */
export function joDocumentTaxSubtotalNode(input: {
  readonly groupingKey: JoTaxGroupingKey;
  readonly taxableAmountCurrency: number;
  readonly taxAmountCurrency: number;
  readonly currencyName: string;
}): XmlNode {
  return {
    'cbc:TaxableAmount': {
      _text: joFormatFloat(input.taxableAmountCurrency),
      currencyID: input.currencyName,
    },
    'cbc:TaxAmount': {
      _text: joFormatFloat(input.taxAmountCurrency),
      currencyID: input.currencyName,
    },
    'cbc:Percent': null,
    'cac:TaxCategory': joTaxCategoryNode(input.groupingKey),
  };
}

/**
 * _add_document_line_tax_total_nodes (account_edi_xml_ubl_21_jo.py:413-455):
 * one line subtotal per grouping key; every TaxableAmount is the line's
 * tax-excluded total, as the JoFotara spec requires.
 */
export function joLineTaxSubtotalNode(input: {
  readonly groupingKey: JoTaxGroupingKey;
  readonly taxableAmountCurrency: number;
  readonly taxAmountCurrency: number;
  readonly currencyName: string;
}): XmlNode {
  return {
    'cbc:TaxableAmount': {
      _text: joFormatFloat(input.taxableAmountCurrency),
      currencyID: input.currencyName,
    },
    'cbc:TaxAmount': {
      _text: joFormatFloat(input.taxAmountCurrency),
      currencyID: input.currencyName,
    },
    'cac:TaxCategory': joTaxCategoryNode(input.groupingKey),
  };
}

/**
 * _add_invoice_line_price_nodes (account_edi_xml_ubl_21_jo.py:465-474) with
 * _get_line_discount_allowance_charge_node (:476-487): the 9-decimal gross
 * unit price, and the absolute line discount as an AllowanceCharge under the
 * price (always emitted, reason DISCOUNT).
 */
export function joLinePriceNode(input: {
  readonly grossPriceUnitCurrency: number;
  readonly discountAmountCurrency: number;
  readonly currencyName: string;
}): XmlNode {
  return {
    'cac:Price': {
      'cbc:PriceAmount': {
        _text: joFormatFloat(input.grossPriceUnitCurrency),
        currencyID: input.currencyName,
      },
      'cac:AllowanceCharge': {
        'cbc:ChargeIndicator': { _text: 'false' },
        'cbc:AllowanceChargeReason': { _text: 'DISCOUNT' },
        'cbc:Amount': {
          _text: joFormatFloat(Math.abs(input.discountAmountCurrency)),
          currencyID: input.currencyName,
        },
      },
    },
  };
}

/** _add_invoice_line_id_nodes (account_edi_xml_ubl_21_jo.py:372-375): the matched EDI id, else the line index. */
export function joLineIdNode(ediIds: Readonly<Record<number, number>>, lineIdx: number): XmlNode {
  return { 'cbc:ID': { _text: ediIds[lineIdx] ?? lineIdx } };
}

/** _get_line_edi_id (account_edi_xml_ubl_21_jo.py:377-379): the default id is kept as-is. */
export function joLineEdiId(defaultId: number): number {
  return defaultId;
}

/** _add_invoice_line_amount_nodes (account_edi_xml_ubl_21_jo.py:404-407): the quantity is always in pieces. */
export function joLineQuantityUnitCode(): 'PCE' {
  return 'PCE';
}

/** _add_invoice_line_item_nodes (account_edi_xml_ubl_21_jo.py:457-459): the item description is dropped. */
export function joClearItemDescription(item: XmlNode): XmlNode {
  return { ...item, 'cbc:Description': null };
}

/** _add_document_line_tax_category_nodes (account_edi_xml_ubl_21_jo.py:461-463): no ClassifiedTaxCategory. */
export function joLineClassifiedTaxCategoryNode(): null {
  return null;
}

/** _add_invoice_line_allowance_charge_nodes (account_edi_xml_ubl_21_jo.py:409-411): the discount lives in Price. */
export function joLineAllowanceChargeNode(): null {
  return null;
}
