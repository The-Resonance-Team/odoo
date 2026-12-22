// Pure ZATCA UBL node values and export decisions.
// Source: odoo-old/addons/l10n_sa_edi/models/zatca_ubl_mixin.py
//   _add_document_tax_grouping_function_vals :54-79
//   _add_document_line_item_nodes             :204-209
//   _add_document_line_price_nodes           :221-235
//   _l10n_sa_get_namespaces                  :237-254
//   _get_document_allowance_charge_node       :256-288
//   _set_delivery_nodes                      :290-309
// and odoo-old/addons/l10n_sa_edi/models/account_edi_xml_ubl_21_zatca.py
//   _is_document_allowance_charge   :44-49
//   _add_invoice_header_nodes      :51-114
//   _add_invoice_line_nodes        :162-201
//   _get_prepayment_line_tax_total_node :255-284

import { formatFloat } from '@odoo/addon-account-edi-ubl-cii';

import { riyadhParts } from './datetime';
import type { PartnerRef, SaTaxGroupingKey, SaTaxRef } from './refs';
import { zatcaTaxCategoryCode, zatcaTaxExemptionReason } from './tax-category';

/** _l10n_sa_get_namespaces (zatca_ubl_mixin.py:237-254). */
export const ZATCA_NAMESPACES: Readonly<Record<string, string>> = {
  cac: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
  cbc: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
  ext: 'urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2',
  sig: 'urn:oasis:names:specification:ubl:schema:xsd:CommonSignatureComponents-2',
  sac: 'urn:oasis:names:specification:ubl:schema:xsd:SignatureAggregateComponents-2',
  sbc: 'urn:oasis:names:specification:ubl:schema:xsd:SignatureBasicComponents-2',
  ds: 'http://www.w3.org/2000/09/xmldsig#',
  xades: 'http://uri.etsi.org/01903/v1.3.2#',
};

/** ProfileID of every ZATCA document (account_edi_xml_ubl_21_zatca.py:60). */
export const ZATCA_PROFILE_ID = 'reporting:1.0';

/** Placeholder previous-invoice hash used in sandbox or before any submission (account_edi_xml_ubl_21_zatca.py:73-81). */
export const DEFAULT_PIH =
  'NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==';

/**
 * Previous Invoice Hash (KSA-13) choice (account_edi_xml_ubl_21_zatca.py:73-81):
 * the sandbox mode or a journal without a latest hash uses the placeholder,
 * otherwise the journal's latest submission hash.
 */
export function previousInvoiceHash(input: {
  readonly apiMode: string;
  readonly latestSubmissionHash?: string | null;
}): string {
  if (input.apiMode === 'sandbox' || !input.latestSubmissionHash) {
    return DEFAULT_PIH;
  }
  return input.latestSubmissionHash;
}

export interface AdditionalDocumentReference {
  readonly id: 'QR' | 'PIH' | 'ICV';
  readonly attachment?: { readonly text: string; readonly mimeCode: 'text/plain' };
  readonly uuid?: number | string;
}

/**
 * AdditionalDocumentReference (account_edi_xml_ubl_21_zatca.py:83-110): a
 * simplified invoice gets a QR placeholder, every invoice the PIH and ICV.
 * Odoo emits None entries for the absent ones; they are simply omitted here.
 */
export function additionalDocumentReferences(input: {
  readonly invoiceType: string;
  readonly chainIndex: number | string;
  readonly pih: string;
}): AdditionalDocumentReference[] {
  const references: AdditionalDocumentReference[] = [];
  if (input.invoiceType === 'simplified') {
    references.push({ id: 'QR', attachment: { text: 'N/A', mimeCode: 'text/plain' } });
  }
  references.push({ id: 'PIH', attachment: { text: input.pih, mimeCode: 'text/plain' } });
  references.push({ id: 'ICV', uuid: input.chainIndex });
  return references;
}

/** Signature is only emitted for simplified invoices (account_edi_xml_ubl_21_zatca.py:100-107). */
export function signatureRequired(invoiceType: string): boolean {
  return invoiceType === 'simplified';
}

export const ZATCA_SIGNATURE = {
  id: 'urn:oasis:names:specification:ubl:signature:Invoice',
  signatureMethod: 'urn:oasis:names:specification:ubl:dsig:enveloped:xades',
} as const;

export interface RiyadhIssue {
  readonly issueDate: string;
  readonly issueTime: string;
}

/** IssueDate/IssueTime in Asia/Riyadh (account_edi_xml_ubl_21_zatca.py:56-62). */
export function riyadhIssue(instant: Date): RiyadhIssue {
  const parts = riyadhParts(instant);
  const pad = (value: number) => String(value).padStart(2, '0');
  return {
    issueDate: `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`,
    issueTime: `${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`,
  };
}

export interface InvoiceTypeCodeNode {
  readonly value: number;
  readonly name: string;
}

/** InvoiceTypeCode node values (account_edi_xml_ubl_21_zatca.py:63-72). */
export function invoiceTypeCodeNode(input: {
  readonly ublCode: number;
  readonly name: string;
}): InvoiceTypeCodeNode {
  return { value: input.ublCode, name: input.name };
}

export interface DeliveryNodes {
  readonly actualDeliveryDate: string;
  readonly latestDeliveryDate?: string;
  readonly deliveryLocation: null;
}

/**
 * _set_delivery_nodes (zatca_ubl_mixin.py:290-309): only when the document has
 * a Delivery node; the location is cleared, a missing actual date falls back
 * to the issue datetime, and a supply end date becomes LatestDeliveryDate.
 */
export function deliveryNodes(input: {
  readonly hasDeliveryNode: boolean;
  readonly actualDeliveryDate?: string | null;
  readonly issueDate: string;
  readonly supplyEndDate?: string | null;
}): DeliveryNodes | null {
  if (!input.hasDeliveryNode) {
    return null;
  }
  const nodes: { actualDeliveryDate: string; latestDeliveryDate?: string; deliveryLocation: null } =
    {
      actualDeliveryDate: input.actualDeliveryDate || input.issueDate,
      deliveryLocation: null,
    };
  if (input.supplyEndDate) {
    nodes.latestDeliveryDate = input.supplyEndDate;
  }
  return nodes;
}

/** _is_document_allowance_charge (account_edi_xml_ubl_21_zatca.py:44-49). */
export function isDocumentAllowanceCharge(baseLine: {
  readonly specialType?: string | null;
  readonly totalExcludedCurrency: number;
}): boolean {
  return baseLine.specialType === 'early_payment' || baseLine.totalExcludedCurrency < 0;
}

export type DocumentAllowanceCharge =
  | { readonly kind: 'base-ubl-early-payment' }
  | {
      readonly kind: 'global-discount';
      readonly chargeIndicator: 'false';
      readonly reasonCode: '95';
      readonly reason: 'Discount';
      readonly amount: string | null;
      readonly currencyId: string;
      readonly taxCategories: readonly SaTaxGroupingKey[];
    };

/**
 * _get_document_allowance_charge_node (zatca_ubl_mixin.py:256-288): an early
 * payment is delegated to the base UBL builder (not ported here), a negative
 * base amount becomes a document-level discount with reason code 95, and any
 * other line produces no node.
 */
export function documentAllowanceCharge(input: {
  readonly specialType?: string | null;
  readonly totalExcludedCurrency: number;
  readonly currencyName: string;
  readonly taxCategories: readonly SaTaxGroupingKey[];
}): DocumentAllowanceCharge | null {
  if (input.specialType === 'early_payment') {
    return { kind: 'base-ubl-early-payment' };
  }
  if (input.totalExcludedCurrency < 0) {
    return {
      kind: 'global-discount',
      chargeIndicator: 'false',
      reasonCode: '95',
      reason: 'Discount',
      amount: formatFloat(Math.abs(input.totalExcludedCurrency), 2),
      currencyId: input.currencyName,
      taxCategories: input.taxCategories,
    };
  }
  return null;
}

/** _add_document_line_item_nodes (zatca_ubl_mixin.py:204-209): code, else default code. */
export function sellersItemIdentification(product: {
  readonly code?: string | null;
  readonly defaultCode?: string | null;
}): string | null {
  return product.code || product.defaultCode || null;
}

/**
 * _add_document_line_price_nodes (zatca_ubl_mixin.py:221-235): PriceAmount is
 * rounded to 10 decimals for BR-KSA-EN16931-11. Python's round is half-even;
 * this helper implements half-even on binary floats, so exact decimal ties
 * remain subject to float representation like in Python.
 */
export function priceAmount(grossPriceUnit: number): number {
  const factor = 1e10;
  const scaled = grossPriceUnit * factor;
  const floor = Math.floor(scaled);
  const diff = scaled - floor;
  if (Math.abs(diff - 0.5) < 1e-9) {
    return (floor % 2 === 0 ? floor : floor + 1) / factor;
  }
  return Math.round(scaled) / factor;
}

/** The grouping functions of _add_document_tax_grouping_function_vals (zatca_ubl_mixin.py:54-79). */
export function zatcaTotalGroupingFunction(
  taxData: { readonly tax?: SaTaxRef } | null | undefined,
): true | null {
  const tax = taxData?.tax;
  if (tax && (tax.amount ?? 0) < 0) {
    return null;
  }
  return true;
}

export function zatcaTaxGroupingFunction(
  customer: PartnerRef,
  supplier: PartnerRef,
  taxData: { readonly tax?: SaTaxRef } | null | undefined,
): SaTaxGroupingKey | null {
  const tax = taxData?.tax ?? null;
  if (tax && (tax.amount ?? 0) < 0) {
    return null;
  }
  const category = zatcaTaxCategoryCode(customer, supplier, tax);
  const exemption = zatcaTaxExemptionReason(customer, supplier, tax);
  return {
    taxCategoryCode: category,
    taxExemptionReasonCode: exemption.taxExemptionReasonCode,
    taxExemptionReason: exemption.taxExemptionReason,
    amount: tax?.amount ?? 0,
    amountType: tax?.amountType ?? 'percent',
  };
}
