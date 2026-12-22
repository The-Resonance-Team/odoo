// Source: odoo-old/addons/l10n_ae_ubl_pint/models/account_edi_xml_pint_ae.py
//   _fill_document_values_invoice        :380-387
//   _fill_document_values_credit_note    :389-404
//   _ubl_add_tax_currency_code_node      :435-461
//   _ubl_add_delivery_nodes              :680-694
//   _ubl_add_invoice_period_nodes        :696-728
//
// The document node is a plain tree; the parent values are inputs, as the
// base UBL and PINT builders are ported elsewhere.

import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import {
  getAeBillingReferenceNodes,
  getAeBuyerCustomerPartyNode,
  getAeProfileExecutionId,
  getAeSellerSupplierPartyNode,
} from './document-nodes';
import { roundHalfEven } from './numbers';
import { hasAeTransactionType } from './transaction-type';

export interface AeInvoiceDocumentValuesInput {
  readonly uuid: string;
  readonly transactionTypeCode?: string | false | null;
  readonly beneficiaryId?: string | null;
  readonly principalId?: string | null;
}

/**
 * _fill_document_values_invoice (account_edi_xml_pint_ae.py:380-387): the
 * document UUID (BTAE-07), the transaction type flags as ProfileExecutionID
 * (BTAE-02, 00000000 when none) and the Beneficiary/Principal party blocks.
 */
export function getAeInvoiceDocumentValues(
  documentNode: XmlNode,
  input: AeInvoiceDocumentValuesInput,
): XmlNode {
  const node: XmlNode = {
    ...documentNode,
    'cbc:UUID': { _text: input.uuid },
    'cbc:ProfileExecutionID': {
      _text: getAeProfileExecutionId(input.transactionTypeCode),
    },
  };
  const buyer = getAeBuyerCustomerPartyNode(input.beneficiaryId);
  if (buyer) {
    node['cac:BuyerCustomerParty'] = buyer;
  }
  const seller = getAeSellerSupplierPartyNode(input.principalId);
  if (seller) {
    node['cac:SellerSupplierParty'] = seller;
  }
  return node;
}

export interface AeCreditNoteDocumentValuesInput {
  readonly uuid: string;
  readonly transactionTypeCode?: string | false | null;
  readonly creditNoteReason?: string | null;
  readonly reversedEntryName?: string | null;
  readonly beneficiaryId?: string | null;
  readonly principalId?: string | null;
}

/**
 * _fill_document_values_credit_note (account_edi_xml_pint_ae.py:389-404): the
 * UUID, the ProfileExecutionID, the BTAE-03 reason as DiscrepancyResponse,
 * the billing reference pass and the Beneficiary/Principal party blocks.
 */
export function getAeCreditNoteDocumentValues(
  documentNode: XmlNode,
  input: AeCreditNoteDocumentValuesInput,
): XmlNode {
  const currentReferences = Array.isArray(documentNode['cac:BillingReference'])
    ? (documentNode['cac:BillingReference'] as XmlNode[])
    : [];
  return {
    ...documentNode,
    'cbc:UUID': { _text: input.uuid },
    'cbc:ProfileExecutionID': {
      _text: getAeProfileExecutionId(input.transactionTypeCode),
    },
    'cac:DiscrepancyResponse': {
      'cbc:ResponseCode': { _text: input.creditNoteReason ?? null },
    },
    'cac:BillingReference': getAeBillingReferenceNodes(currentReferences, {
      isCreditNoteDocument: true,
      creditNoteReason: input.creditNoteReason,
      reversedEntryName: input.reversedEntryName,
    }),
    ...(getAeBuyerCustomerPartyNode(input.beneficiaryId)
      ? { 'cac:BuyerCustomerParty': getAeBuyerCustomerPartyNode(input.beneficiaryId) }
      : {}),
    ...(getAeSellerSupplierPartyNode(input.principalId)
      ? { 'cac:SellerSupplierParty': getAeSellerSupplierPartyNode(input.principalId) }
      : {}),
  };
}

export interface AeTaxExchangeRateInput {
  readonly documentCurrency: string;
  readonly companyCurrency: string;
  readonly invoiceCurrencyRate?: number | false | null;
  readonly invoiceDate?: string | null;
  readonly amountTotalSigned?: number | null;
}

/**
 * _ubl_add_tax_currency_code_node override (account_edi_xml_pint_ae.py:435-461):
 * when the document currency differs from the company (tax) currency, the
 * BTAE-04 exchange rate is the inverse of invoice_currency_rate rounded to the
 * six decimals ibr-002-ae allows, and the AED total with VAT is carried as an
 * additional document reference.
 */
export function getAeTaxExchangeRateNode(
  documentNode: XmlNode,
  input: AeTaxExchangeRateInput,
): XmlNode {
  if (input.documentCurrency === input.companyCurrency) {
    return { ...documentNode };
  }
  const rate = input.invoiceCurrencyRate
    ? roundHalfEven(1 / input.invoiceCurrencyRate, 6)
    : input.invoiceCurrencyRate;
  const totalCompanyCcy = Math.abs(input.amountTotalSigned ?? 0);
  return {
    ...documentNode,
    'cac:TaxExchangeRate': {
      'cbc:SourceCurrencyCode': { _text: input.documentCurrency },
      'cbc:TargetCurrencyCode': { _text: input.companyCurrency },
      'cbc:CalculationRate': { _text: rate },
      'cbc:Date': { _text: input.invoiceDate ?? null },
    },
    'cac:AdditionalDocumentReference': [
      {
        'cbc:ID': { _text: 'aedtotal-incl-vat' },
        'cbc:DocumentTypeCode': { _text: 'aedtotal-incl-vat' },
        'cbc:DocumentDescription': { _text: totalCompanyCcy.toFixed(2) },
      },
    ],
  };
}

/**
 * _ubl_add_delivery_nodes override (account_edi_xml_pint_ae.py:680-694):
 * BTAE-22 is added under every cac:Delivery node when an incoterm is set
 * (ibr-196-ae rejects DeliveryTerms without an ID).
 */
export function getAeDeliveryNode(
  deliveryNode: XmlNode | XmlNode[] | null | undefined,
  incotermCode?: string | null,
): XmlNode | XmlNode[] | null {
  if (!incotermCode) {
    return deliveryNode ?? null;
  }
  const addTerms = (node: XmlNode): XmlNode => ({
    ...node,
    'cac:DeliveryTerms': { 'cbc:ID': { _text: incotermCode } },
  });
  if (Array.isArray(deliveryNode)) {
    return deliveryNode.map((node) => (node ? addTerms(node) : node));
  }
  return deliveryNode ? addTerms(deliveryNode) : null;
}

export interface AeInvoicePeriodLine {
  readonly startDate?: string | null;
  readonly endDate?: string | null;
}

export interface AeInvoicePeriodInput {
  readonly transactionTypeCodes?: readonly string[];
  readonly billingFrequency?: string | null;
  readonly linePeriods?: readonly AeInvoicePeriodLine[];
  readonly deliveryDate?: string | null;
  readonly invoiceDate?: string | null;
}

/**
 * _ubl_add_invoice_period_nodes override (account_edi_xml_pint_ae.py:696-728):
 * the period (IBG-14) is written for a Summary invoice or a billing frequency
 * (BTAE-06), from the earliest line start to the latest line end when every
 * line has both, else the delivery date or the invoice date. The description
 * code is the billing frequency. The ISO dates compare as strings like the
 * Python date objects; the due date is never used.
 */
export function getAeInvoicePeriodNode(basePeriod: XmlNode, input: AeInvoicePeriodInput): XmlNode {
  if (!hasAeTransactionType(input.transactionTypeCodes, '00010000') && !input.billingFrequency) {
    return { ...basePeriod };
  }
  const periods = input.linePeriods ?? [];
  let startDate: string | null;
  let endDate: string | null;
  if (periods.length && periods.every((period) => period.startDate && period.endDate)) {
    const starts = periods.map((period) => period.startDate as string);
    const ends = periods.map((period) => period.endDate as string);
    startDate = starts.reduce((left, right) => (left < right ? left : right));
    endDate = ends.reduce((left, right) => (left > right ? left : right));
  } else {
    startDate = endDate = input.deliveryDate || input.invoiceDate || null;
  }
  return {
    ...basePeriod,
    'cbc:StartDate': { _text: startDate },
    'cbc:EndDate': { _text: endDate },
    'cbc:DescriptionCode': { _text: input.billingFrequency || null },
  };
}
