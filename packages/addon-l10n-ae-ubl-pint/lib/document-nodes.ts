// Source: odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py
//   _get_customization_id                        :46-53
//   _can_export_selfbilling                      :55-58
//   _ubl_add_invoice_type_code_node              :60-73
//   _get_document_type_code_node                :75-85
//   _ubl_add_credit_note_type_code_node          :87-100
//   _ubl_add_accounting_customer_party_endpoint_id_node :102-111
//   _ubl_add_payment_means_nodes                 :172-198
//   _ubl_add_order_reference_node               :200-211
//   _ubl_add_billing_reference_nodes            :213-236
//   _ubl_add_ae_buyer_customer_party_node        :406-418
//   _ubl_add_ae_seller_supplier_party_node       :420-433
//   _ubl_add_customization_id_node              :487-496
//
// Odoo mutates `vals['document_node']`; these return copies, like the other
// addon packages do for in-place methods. Undefined means the override leaves
// the parent value untouched.

import type { NodeValue, XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import { hasAeTransactionType } from './transaction-type';

export type AeProcessType = 'billing' | 'selfbilling';

export type AeLeafText = string | number | boolean | null;

function asNode(value: XmlNode[keyof XmlNode] | undefined): XmlNode | null {
  if (!value || Array.isArray(value) || typeof value !== 'object') {
    return null;
  }
  return value as XmlNode;
}

function nodeText(node: XmlNode | null | undefined, key: string): AeLeafText {
  const child = asNode(node?.[key]);
  return (child?._text as AeLeafText | undefined) ?? null;
}

function setNodeText(node: XmlNode, key: string, text: AeLeafText): XmlNode {
  const child = asNode(node[key]);
  return { ...node, [key]: { ...(child ?? {}), _text: text } };
}

/** _get_customization_id (account_edi_xml_pint_ae.py:46-53): IBT-024. */
export function pintAeCustomizationId(processType: string = 'billing'): string | null {
  return processType === 'billing' || processType === 'selfbilling'
    ? `urn:peppol:pint:${processType}-1@ae-1`
    : null;
}

/** _can_export_selfbilling (account_edi_xml_pint_ae.py:55-58): AE supports it. */
export function canExportAeSelfbilling(): boolean {
  return true;
}

/** The BTAE-02 flag string exported as cbc:ProfileExecutionID, 00000000 when unset. */
export function getAeProfileExecutionId(flagsCode?: string | false | null): string {
  return flagsCode || '00000000';
}

export interface AeInvoiceTypeCodeInput {
  readonly isSelfInvoice: boolean;
  readonly isInvoice: boolean;
  readonly invoiceType?: string | null;
}

/**
 * _ubl_add_invoice_type_code_node override (account_edi_xml_pint_ae.py:60-73):
 * 389 for a self-billed invoice, then 480 for a commercial one; the parent
 * code is kept otherwise.
 */
export function pintAeInvoiceTypeCodeNode(
  documentNode: XmlNode,
  input: AeInvoiceTypeCodeInput,
): XmlNode {
  let node = documentNode;
  if (input.isSelfInvoice) {
    node = setNodeText(node, 'cbc:InvoiceTypeCode', 389);
  }
  if (!input.isInvoice) {
    return node;
  }
  if (input.invoiceType === 'commercial') {
    node = setNodeText(node, 'cbc:InvoiceTypeCode', 480);
  }
  return node;
}

export interface AeCreditNoteTypeCodeInput {
  readonly isSelfCreditNote: boolean;
  /** credit_note or self_credit_note. */
  readonly isCreditNoteDocument: boolean;
  readonly invoiceType?: string | null;
}

/**
 * _ubl_add_credit_note_type_code_node override
 * (account_edi_xml_pint_ae.py:87-100): 261 for a self-billed credit note, then
 * 81 for a commercial one; the parent code is kept otherwise.
 */
export function pintAeCreditNoteTypeCodeNode(
  documentNode: XmlNode,
  input: AeCreditNoteTypeCodeInput,
): XmlNode {
  let node = documentNode;
  if (input.isSelfCreditNote) {
    node = setNodeText(node, 'cbc:CreditNoteTypeCode', 261);
  }
  if (!input.isCreditNoteDocument) {
    return node;
  }
  if (input.invoiceType === 'commercial') {
    node = setNodeText(node, 'cbc:CreditNoteTypeCode', 81);
  }
  return node;
}

/**
 * _get_document_type_code_node (account_edi_xml_pint_ae.py:75-85): the type
 * code of the embedded PDF, the document's own: 480/380 invoice, 81/381
 * credit note (commercial or not), 389 self-billed invoice, 261 self-billed
 * credit note. Null for no code.
 */
export function getAeDocumentTypeCode(input: {
  readonly moveType?: string | null;
  readonly invoiceType?: string | null;
}): NodeValue | null {
  const isCommercial = input.invoiceType === 'commercial';
  const code: number | undefined = (
    {
      out_invoice: isCommercial ? 480 : 380,
      out_refund: isCommercial ? 81 : 381,
      in_invoice: 389,
      in_refund: 261,
    } as Readonly<Record<string, number>>
  )[input.moveType ?? ''];
  return code === undefined ? null : { _text: code };
}

/** _ubl_add_customization_id_node override (account_edi_xml_pint_ae.py:487-496). */
export function pintAeCustomizationIdNode(documentNode: XmlNode, isSelfBilling: boolean): XmlNode {
  return setNodeText(
    documentNode,
    'cbc:CustomizationID',
    pintAeCustomizationId(isSelfBilling ? 'selfbilling' : 'billing'),
  );
}

/** BTAE-01 Beneficiary ID in its own BuyerCustomerParty (account_edi_xml_pint_ae.py:406-418). */
export function getAeBuyerCustomerPartyNode(beneficiaryId?: string | null): XmlNode | undefined {
  if (!beneficiaryId) {
    return undefined;
  }
  return {
    'cac:Party': {
      'cac:PartyIdentification': {
        'cbc:ID': { _text: beneficiaryId },
      },
    },
  };
}

/** BTAE-14 Principal ID in its own SellerSupplierParty (account_edi_xml_pint_ae.py:420-433). */
export function getAeSellerSupplierPartyNode(principalId?: string | null): XmlNode | undefined {
  if (!principalId) {
    return undefined;
  }
  return {
    'cac:Party': {
      'cac:PartyIdentification': {
        'cbc:ID': { _text: principalId },
      },
    },
  };
}

/**
 * _ubl_add_accounting_customer_party_endpoint_id_node override
 * (account_edi_xml_pint_ae.py:102-111): a predefined endpoint replaces the
 * buyer's own with scheme 0235; without one the party node is unchanged.
 */
export function getAeEndpointIdNode(
  partyNode: XmlNode,
  predefinedEndpoint?: string | null,
): XmlNode {
  if (!predefinedEndpoint) {
    return partyNode;
  }
  return {
    ...partyNode,
    'cbc:EndpointID': { _text: predefinedEndpoint, schemeID: '0235' },
  };
}

export interface AePaymentMeansInput {
  readonly isCreditNote: boolean;
  readonly transactionTypeCodes?: readonly string[];
  readonly paymentMeansCode: number;
  readonly paymentMeansName: string;
  readonly paymentReference?: string | null;
  readonly name?: string | null;
  readonly hasPartnerBank?: boolean;
  readonly payeeFinancialAccount?: XmlNode | null;
}

/**
 * _ubl_add_payment_means_nodes override (account_edi_xml_pint_ae.py:172-198):
 * none on credit notes and Deemed Supply (ibr-191-ae), otherwise the UNCL4461
 * code with its name and the payment reference (or invoice name) as PaymentID.
 * A credit transfer to a partner bank keeps the parent's payee account node.
 */
export function getAePaymentMeansNodes(input: AePaymentMeansInput): XmlNode[] {
  if (input.isCreditNote || hasAeTransactionType(input.transactionTypeCodes, '01000000')) {
    return [];
  }
  const node: XmlNode = {
    'cbc:PaymentMeansCode': {
      _text: input.paymentMeansCode,
      name: input.paymentMeansName,
    },
    'cbc:PaymentID': { _text: input.paymentReference || input.name || null },
  };
  if (input.paymentMeansCode === 30 && input.hasPartnerBank) {
    node['cac:PayeeFinancialAccount'] = input.payeeFinancialAccount ?? null;
  }
  return [node];
}

export interface AeOrderReferenceInput {
  readonly isBillingDocument: boolean;
  readonly customerReference?: string | null;
}

/**
 * _ubl_add_order_reference_node override (account_edi_xml_pint_ae.py:200-211):
 * no cac:OrderReference on a billing document without a Customer Reference,
 * since its mandatory cbc:ID (IBT-013) would otherwise be the invoice number.
 */
export function getAeOrderReferenceNode(
  documentNode: XmlNode,
  input: AeOrderReferenceInput,
): XmlNode {
  if (input.isBillingDocument && !input.customerReference) {
    return { ...documentNode, 'cac:OrderReference': null };
  }
  return { ...documentNode };
}

export interface AeBillingReferenceInput {
  readonly isCreditNoteDocument: boolean;
  readonly creditNoteReason?: string | null;
  readonly reversedEntryName?: string | null;
}

/**
 * _ubl_add_billing_reference_nodes override
 * (account_edi_xml_pint_ae.py:213-236): a Volume Discount credit note drops
 * every reference; another credit note keeps the parent's, or falls back to
 * the named reversed invoice when the parent found none.
 */
export function getAeBillingReferenceNodes(
  nodes: readonly XmlNode[],
  input: AeBillingReferenceInput,
): XmlNode[] {
  if (!input.isCreditNoteDocument) {
    return [...nodes];
  }
  if (input.creditNoteReason === 'VD') {
    return [];
  }
  if (nodes.length) {
    return [...nodes];
  }
  if (input.reversedEntryName && input.reversedEntryName !== '/') {
    return [
      ...nodes,
      {
        'cac:InvoiceDocumentReference': {
          'cbc:ID': { _text: input.reversedEntryName },
        },
      },
    ];
  }
  return [...nodes];
}

export { asNode as aeAsNode, nodeText as aeNodeText, setNodeText as aeSetNodeText };
