// Pure ports of the sale order UBL/BIS3 export helpers of Odoo 20.
// Source: odoo-old/addons/sale_edi_ubl/models/sale_edi_xml_ubl_bis3.py
//   _add_sale_order_config_vals                              :78-102
//   _add_sale_order_header_nodes                             :123-139
//   _ubl_get_delivery_node_from_delivery_address             :157-162
//   _add_sale_order_delivery_nodes (retro-compatibility)     :164-175
//   _add_sale_order_payment_terms_nodes                      :177-182
//   _ubl_add_legal_monetary_total_line_extension_amount_node :213-224
//   _add_sale_order_line_nodes (line indexes)                :236-258
//   _ubl_get_line_allowance_charge_discount_node             :311-318
//
// Records are plain values and the XML serialization (dict_to_xml, the QWeb
// Order template, etree) stays with the caller.

import { FloatFmt } from '@odoo/addon-account-edi-ubl-cii';

import type { XmlNode, XmlNodeValue } from '@odoo/addon-account-edi-ubl-cii';

import type { RecordId } from './types';

// -------------------------------------------------------------------------
// Sale order configuration
// -------------------------------------------------------------------------

export const SALE_ORDER_DOCUMENT_TYPE = 'order';
export const SALE_ORDER_USE_COMPANY_CURRENCY = false;
export const SALE_ORDER_FIXED_TAXES_AS_ALLOWANCE_CHARGES = true;

export interface PartnerDeliveryAddresses {
  /** sale_order.partner_shipping_id. */
  readonly partnerShippingId?: RecordId | null;
  /** customer.child_ids filtered on type == 'delivery', in record order. */
  readonly customerDeliveryAddressIds: readonly RecordId[];
  readonly customerId: RecordId;
}

/**
 * _add_sale_order_config_vals (:78-102): the shipping partner is the order's
 * shipping partner, else the customer's first delivery address, else the
 * customer.
 */
export function selectPartnerShipping(input: PartnerDeliveryAddresses): RecordId {
  if (input.partnerShippingId) {
    return input.partnerShippingId;
  }
  const firstDeliveryAddress = input.customerDeliveryAddressIds[0];
  if (firstDeliveryAddress !== undefined) {
    return firstDeliveryAddress;
  }
  return input.customerId;
}

export interface SaleOrderConfigInput extends PartnerDeliveryAddresses {
  /** sale_order.company_id.partner_id.commercial_partner_id. */
  readonly supplierId: RecordId;
  readonly companyId: RecordId;
  readonly currencyId: RecordId;
  readonly companyCurrencyId: RecordId;
}

export interface SaleOrderConfigVals {
  readonly document_type: 'order';
  readonly supplier: RecordId;
  readonly customer: RecordId;
  readonly partner_shipping: RecordId;
  readonly company: RecordId;
  readonly currency_id: RecordId;
  readonly company_currency_id: RecordId;
  readonly use_company_currency: false;
  readonly fixed_taxes_as_allowance_charges: true;
}

/**
 * _add_sale_order_config_vals (:78-102): the configuration values of the
 * order document. Relational values are ids, not recordsets.
 */
export function computeSaleOrderConfigVals(input: SaleOrderConfigInput): SaleOrderConfigVals {
  return {
    document_type: 'order',
    supplier: input.supplierId,
    customer: input.customerId,
    partner_shipping: selectPartnerShipping(input),
    company: input.companyId,
    currency_id: input.currencyId,
    company_currency_id: input.companyCurrencyId,
    use_company_currency: false,
    fixed_taxes_as_allowance_charges: true,
  };
}

// -------------------------------------------------------------------------
// Header, payment terms and delivery
// -------------------------------------------------------------------------

export const SALE_ORDER_CUSTOMIZATION_ID = 'urn:fdc:peppol.eu:poacc:trns:order:3';
export const SALE_ORDER_PROFILE_ID = 'urn:fdc:peppol.eu:poacc:bis:ordering:3';
export const SALE_ORDER_ORDER_TYPE_CODE = '220';

export interface SaleOrderHeaderInput {
  readonly name: string;
  /** sale_order.create_date.date(), already an ISO date string. */
  readonly issueDate: string;
  /** html2plaintext(sale_order.note); the tool itself stays with the caller. */
  readonly note?: string | null;
  readonly currencyName: string;
  /** sale_order.validity_date, already an ISO date string. */
  readonly validityDate: string;
  readonly clientOrderRef: string;
}

/** _add_sale_order_header_nodes (:123-139): the header node values. */
export function getSaleOrderHeaderNode(input: SaleOrderHeaderInput): XmlNode {
  return {
    'cbc:CustomizationID': { _text: SALE_ORDER_CUSTOMIZATION_ID },
    'cbc:ProfileID': { _text: SALE_ORDER_PROFILE_ID },
    'cbc:ID': { _text: input.name },
    'cbc:IssueDate': { _text: input.issueDate },
    'cbc:OrderTypeCode': { _text: SALE_ORDER_ORDER_TYPE_CODE },
    'cbc:Note': input.note ? { _text: input.note } : null,
    'cbc:DocumentCurrencyCode': { _text: input.currencyName },
    'cac:ValidityPeriod': { 'cbc:EndDate': { _text: input.validityDate } },
    'cac:OriginatorDocumentReference': { 'cbc:ID': { _text: input.clientOrderRef } },
  };
}

export interface SaleOrderPaymentTermsNode {
  readonly 'cac:PaymentTerms': XmlNode;
}

/**
 * _add_sale_order_payment_terms_nodes (:177-182): the payment term note,
 * only when the order has a payment term.
 */
export function getSaleOrderPaymentTermsNode(
  paymentTermName?: string | null,
): SaleOrderPaymentTermsNode | null {
  if (!paymentTermName) {
    return null;
  }
  return { 'cac:PaymentTerms': { 'cbc:Note': { _text: paymentTermName } } };
}

/**
 * _ubl_get_delivery_node_from_delivery_address override (:157-162): an order
 * has no actual delivery date nor delivery location. Odoo mutates the node;
 * the port returns a copy.
 */
export function getSaleOrderDeliveryNode(node: XmlNode): XmlNode {
  return {
    ...node,
    'cbc:ActualDeliveryDate': null,
    'cac:DeliveryLocation': null,
  };
}

/**
 * _add_sale_order_delivery_nodes retro-compatibility (:174-175): the base
 * appends nodes to a list, the order keeps the first one. An empty list stays
 * an empty list, as in Odoo's truthiness test.
 */
export function collapseSaleOrderDeliveryNodes(
  delivery: XmlNodeValue | undefined,
): XmlNodeValue | undefined {
  if (Array.isArray(delivery) && delivery.length > 0) {
    return delivery[0];
  }
  return delivery;
}

// -------------------------------------------------------------------------
// Lines and monetary totals
// -------------------------------------------------------------------------

export interface CurrencyRef {
  readonly name: string;
  /** currency.decimal_places. */
  readonly decimalPlaces: number;
}

export interface OrderLineNode {
  readonly 'cac:LineItem'?: {
    readonly 'cbc:LineExtensionAmount'?: { readonly _text?: number | null } | null;
  } | null;
}

export interface LineExtensionAmountNode {
  readonly _text: FloatFmt;
  readonly currencyID: string;
}

/**
 * _ubl_add_legal_monetary_total_line_extension_amount_node (:213-224): the
 * anticipated total's line extension amount is the sum of the order line
 * extension amounts, rendered with the currency decimal places.
 */
export function computeLineExtensionAmountTotal(
  orderLineNodes: readonly OrderLineNode[],
  currency: CurrencyRef,
): LineExtensionAmountNode {
  const lineExtensionAmount = orderLineNodes.reduce(
    (total, lineNode) =>
      total + (lineNode['cac:LineItem']?.['cbc:LineExtensionAmount']?._text ?? 0),
    0,
  );
  return {
    _text: new FloatFmt(lineExtensionAmount, currency.decimalPlaces),
    currencyID: currency.name,
  };
}

export interface IndexedSaleOrderLine<Line> {
  readonly lineIdx: number;
  readonly baseLine: Line;
}

/** _add_sale_order_line_nodes (:236-258): the lines are numbered from 1. */
export function indexSaleOrderLines<Line>(
  baseLines: readonly Line[],
): IndexedSaleOrderLine<Line>[] {
  return baseLines.map((baseLine, index) => ({ lineIdx: index + 1, baseLine }));
}

/**
 * _ubl_get_line_allowance_charge_discount_node override (:311-318): a sale
 * line discount node drops the reason, the multiplier factor and the base
 * amount. Odoo mutates the node; the port returns a copy.
 */
export function getSaleLineAllowanceChargeDiscountNode(node: XmlNode): XmlNode {
  return {
    ...node,
    'cbc:AllowanceChargeReason': null,
    'cbc:MultiplierFactorNumeric': null,
    'cbc:BaseAmount': null,
  };
}
