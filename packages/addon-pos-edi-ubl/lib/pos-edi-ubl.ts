// Pure ports of Odoo 20 pos_edi_ubl decisions (pos_edi_ubl_21.py).
// Source: odoo-old/addons/pos_edi_ubl/models/pos_edi_ubl_21.py
//   _add_pos_order_config_vals          :43-67
//   _add_pos_order_header_nodes          :88-101
//   _add_pos_order_monetary_total_nodes  :119-136
//   _add_pos_order_line_item_nodes       :186-194
//   _export_pos_order_constraints        :200-201
//
// The ORM/XML runtime (AbstractModel, dict_to_xml/lxml, env, the delegated
// account.edi.xml.ubl_21 builders, tax computation and party nodes) is not
// ported; docs/diff/pos_edi_ubl.md maps every method.

import { formatFloat, type XmlNode } from '@odoo/addon-account-edi-ubl-cii';

/** UBL version written by _add_pos_order_header_nodes (pos_edi_ubl_21.py:92). */
export const POS_EDI_UBL_VERSION = '2.0';

/** _add_pos_order_config_vals (pos_edi_ubl_21.py:66): POS amounts stay in order currency. */
export const POS_ORDER_USE_COMPANY_CURRENCY = false;

/** _add_pos_order_config_vals (pos_edi_ubl_21.py:67): fixed taxes render as AllowanceCharges. */
export const POS_ORDER_FIXED_TAXES_AS_ALLOWANCE_CHARGES = true;

/** Document type chosen by _add_pos_order_config_vals (pos_edi_ubl_21.py:54). */
export type PosOrderDocumentType = 'invoice' | 'credit_note';

/**
 * _add_pos_order_config_vals (pos_edi_ubl_21.py:54): a non-negative total is an
 * invoice, a negative total is a credit note.
 */
export function getPosOrderDocumentType(amountTotal: number): PosOrderDocumentType {
  return amountTotal >= 0 ? 'invoice' : 'credit_note';
}

/** InvoiceTypeCode for a customer invoice (pos_edi_ubl_21.py:96, UNTDID 1001). */
export const POS_INVOICE_TYPE_CODE = 380;

export interface PosOrderHeaderInput {
  readonly name: string;
  /** pos.order.date_order value serialized by the caller. */
  readonly dateOrder: string | number;
  readonly amountTotal: number;
  readonly generalCustomerNote?: string | null;
  /** pos.order.currency_id.name. */
  readonly currencyName: string;
}

/**
 * _add_pos_order_header_nodes (pos_edi_ubl_21.py:88-101): the UBL 2.0 header
 * for a POS order. InvoiceTypeCode is emitted only for invoices (380); credit
 * notes omit it (Odoo sets the key to None).
 */
export function buildPosOrderHeaderNodes(input: PosOrderHeaderInput): XmlNode {
  const documentType = getPosOrderDocumentType(input.amountTotal);
  const node: XmlNode = {
    'cbc:UBLVersionID': { _text: POS_EDI_UBL_VERSION },
    'cbc:ID': { _text: input.name },
    'cbc:IssueDate': { _text: input.dateOrder },
    'cbc:Note': { _text: input.generalCustomerNote ?? null },
    'cbc:DocumentCurrencyCode': { _text: input.currencyName },
    'cac:OrderReference': {
      'cbc:ID': { _text: input.name },
    },
  };
  if (documentType === 'invoice') {
    node['cbc:InvoiceTypeCode'] = { _text: POS_INVOICE_TYPE_CODE };
  } else {
    node['cbc:InvoiceTypeCode'] = null;
  }
  return node;
}

export interface PosOrderMonetaryTotalPatchInput {
  /**
   * Odoo reads vals['tax_exclusive_amount{currency_suffix}'] and names it
   * `total_included` (pos_edi_ubl_21.py:125). The caller supplies that value.
   */
  readonly taxExclusiveAmount: number;
  readonly amountPaid: number;
  /** res.currency.decimal_places for the document currency. */
  readonly currencyDecimalPlaces: number;
  /** res.currency.name for the document currency. */
  readonly currencyName: string;
}

/**
 * _add_pos_order_monetary_total_nodes (pos_edi_ubl_21.py:119-136): the
 * PrepaidAmount/PayableAmount patch added to the monetary total node. Prepaid
 * is tax-exclusive amount minus amount paid; payable is amount paid.
 */
export function buildPosOrderMonetaryTotalPatch(input: PosOrderMonetaryTotalPatchInput): XmlNode {
  return {
    'cbc:PrepaidAmount': {
      _text: formatFloat(input.taxExclusiveAmount - input.amountPaid, input.currencyDecimalPlaces),
      currencyID: input.currencyName,
    },
    'cbc:PayableAmount': {
      _text: formatFloat(input.amountPaid, input.currencyDecimalPlaces),
      currencyID: input.currencyName,
    },
  };
}

export interface PosOrderLineItemNameDescription {
  readonly description: string;
  readonly name: string;
}

/**
 * _add_pos_order_line_item_nodes (pos_edi_ubl_21.py:186-194): the item
 * Description/Name derived from a POS line name. Newlines become spaces. When
 * the line name is empty/missing, Odoo leaves the item nodes untouched and this
 * returns null.
 */
export function getPosOrderLineItemNameDescription(
  lineName: string | null | undefined,
  existingName: string | null | undefined = null,
): PosOrderLineItemNameDescription | null {
  const normalized = lineName ? lineName.replaceAll('\n', ' ') : '';
  if (!normalized) {
    return null;
  }
  return {
    description: normalized,
    name: existingName || normalized,
  };
}

/**
 * _export_pos_order_constraints (pos_edi_ubl_21.py:200-201): POS UBL export
 * declares no extra constraints.
 */
export function exportPosOrderConstraints(): Record<string, never> {
  return {};
}
