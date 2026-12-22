// Pure UBL 2.1 French export and import decisions of Odoo 20 l10n_fr_pdp.
// Source: odoo-old/addons/l10n_fr_pdp/models/account_edi_xml_ubl_21_fr.py:6-41,42-64,70-138,139-168,169-197,209-237,238-267
//         odoo-old/addons/l10n_fr_pdp/models/account_edi_ubl.py:6-20
//
// Nodes are plain objects keyed by their XML tag, the same shape Odoo builds
// before dict_to_xml; the XML writer itself is out of scope.

import { truncateEn16931Notes } from '@odoo/addon-account-edi-ubl-cii';

import type { DefaultNotesInput } from './profile';
import { getDefaultNotes } from './profile';

/** French e-invoicing customization id (account_edi_xml_ubl_21_fr.py:6). */
export const PDP_CUSTOMIZATION_ID =
  'urn:cen.eu:en16931:2017#conformant#urn.cpro.gouv.fr:1p0:extended-ctc-fr';

/** Chorus Pro customization id (account_edi_xml_ubl_21_fr.py:8). */
export const CPRO_CUSTOMIZATION_ID =
  'urn:cen.eu:en16931:2017#conformant#urn.cpro.gouv.fr:1p0:extended-ctc-fr';

/** Generic EN16931 customization id (account_edi_xml_ubl_21_fr.py:9). */
export const EN16931_CUSTOMIZATION_ID = 'urn:cen.eu:en16931:2017';

/** Chorus Pro document identifier used as the B2G partner marker (account_edi_xml_ubl_21_fr.py:10). */
export const CPRO_INVOICE_IDENTIFIER =
  'busdox-docid-qns::urn:oasis:names:specification:ubl:schema:xsd:Invoice-2::Invoice##' +
  CPRO_CUSTOMIZATION_ID +
  '::2.1';

/** Allowed note subject codes (account_edi_ubl.py:6). */
export const ALLOWED_CODES: readonly string[] = [
  'PMT',
  'AAB',
  'PMD',
  'TXD',
  'ACC',
  'AAI',
  'SUR',
  'ABL',
  'CUS',
  'BLU',
  'PAI',
];

/** #CODE# pattern (account_edi_ubl.py:7). */
export const ALLOWED_CODES_PATTERN = new RegExp('#(?:' + ALLOWED_CODES.join('|') + ')#', 'g');

export type UblNode = Record<string, unknown>;

/** _pdp_can_invoice_b2g (account_edi_xml_ubl_21_fr.py:21-25): needs l10n_fr_facturx_chorus_pro. */
export function canInvoiceB2g(chorusProInstalled: boolean): boolean {
  return chorusProInstalled;
}

/** _pdp_is_b2g (account_edi_xml_ubl_21_fr.py:26-31): the Chorus Pro marker in supported documents. */
export function isB2g(supportedDocuments: readonly string[] | null | undefined): boolean {
  return (supportedDocuments ?? []).includes(CPRO_INVOICE_IDENTIFIER);
}

/** _pdp_needs_b2g_fields (account_edi_xml_ubl_21_fr.py:32-38). */
export function needsB2gFields(input: {
  readonly chorusProInstalled: boolean;
  readonly supportedDocuments: readonly string[] | null | undefined;
}): boolean {
  return canInvoiceB2g(input.chorusProInstalled) && isB2g(input.supportedDocuments);
}

/** _export_invoice_filename (account_edi_xml_ubl_21_fr.py:39-41). */
export function getUblExportFilename(invoiceName: string): string {
  return invoiceName.replaceAll('/', '_') + '_ubl_21_fr.xml';
}

export interface ExportPartnerInfo {
  readonly displayName: string;
  readonly routingScheme: string | null | undefined;
  readonly routingEndpoint: string | null | undefined;
  readonly preferredIdentifier: {
    readonly scheme?: string | null;
    readonly value?: string | null;
  };
}

export interface ExportConstraintsInput {
  readonly partners: readonly {
    readonly partnerType: 'supplier' | 'customer';
    readonly partner: ExportPartnerInfo;
  }[];
  readonly documentType: string;
  readonly reversedEntryName?: string | null;
  readonly reversedEntryDate?: string | null;
  readonly invoiceName: string;
  readonly customerIsB2g: boolean;
  readonly customerCanInvoiceB2g: boolean;
  readonly cproModuleDisplayName: string;
}

/**
 * _export_invoice_constraints (account_edi_xml_ubl_21_fr.py:42-64): missing
 * PDP identifier or SIREN/SIRET per partner, a credit note without an
 * original invoice and a B2G customer without the Chorus Pro module. As in
 * Odoo, the credit-note key reuses the loop's last partner type.
 */
export function getExportConstraints(input: ExportConstraintsInput): Record<string, string> {
  const constraints: Record<string, string> = {};
  let lastPartnerType: 'supplier' | 'customer' = 'customer';
  for (const { partnerType, partner } of input.partners) {
    lastPartnerType = partnerType;
    if (partner.routingScheme !== '0225' || !partner.routingEndpoint) {
      constraints['ubl_21_fr_' + partnerType + '_pdp_identifier_required'] =
        "The following partner's French e-invoicing identifier is missing: " + partner.displayName;
    }
    if (!partner.preferredIdentifier.scheme || !partner.preferredIdentifier.value) {
      constraints['ubl_21_fr_' + partnerType + '_siret_required'] =
        "The following partner's SIREN or SIRET is missing: " + partner.displayName;
    }
  }
  if (
    input.documentType === 'credit_note' &&
    !(input.reversedEntryName || input.reversedEntryDate)
  ) {
    constraints['ubl_21_fr_' + lastPartnerType + '_refund_invoice_reference'] =
      'You cannot create a Credit Note without an original invoice: ' + input.invoiceName;
  }
  if (input.customerIsB2g && !input.customerCanInvoiceB2g) {
    constraints['ubl_21_fr_cpro_module_missing'] =
      "This partner is behind Chorus PRO. Please install the module '" +
      input.cproModuleDisplayName +
      "'";
  }
  return constraints;
}

export interface UblNote {
  readonly _text: string;
}

/**
 * The note block of _add_invoice_header_nodes (account_edi_xml_ubl_21_fr.py:84-98):
 * existing notes are listified, the default notes are appended as
 * #CODE#content, then every note is capped at 1024 characters.
 */
export function getUblNotes(
  existingNote: UblNote | readonly UblNote[] | null | undefined,
  notesInput: DefaultNotesInput,
): UblNote[] {
  const existing = Array.isArray(existingNote)
    ? [...existingNote]
    : existingNote
      ? [existingNote as UblNote]
      : [];
  const defaults = Object.entries(getDefaultNotes(notesInput)).map(([code, content]) => ({
    _text: '#' + code + '#' + content,
  }));
  const capped = truncateEn16931Notes([...existing, ...defaults].map((note) => note._text));
  return capped.map((text) => ({ _text: text as string }));
}

/**
 * _ubl_add_invoice_type_code_node / _ubl_add_credit_note_type_code_node
 * (account_edi_xml_ubl_21_fr.py:169-186): a downpayment is 386 on an invoice
 * and 503 on a credit note; otherwise the generic code is kept.
 */
export function getInvoiceTypeCode(
  documentType: 'invoice' | 'credit_note' | string,
  isDownpayment: boolean,
  fallback: string | number | null,
): string | number | null {
  if (documentType === 'invoice' && isDownpayment) {
    return 386;
  }
  if (documentType === 'credit_note' && isDownpayment) {
    return 503;
  }
  return fallback;
}

export interface BillingReference {
  readonly id: string;
  readonly issueDate: string;
}

/** The cac:BillingReference for a credit note (account_edi_xml_ubl_21_fr.py:100-107). */
export function getCreditNoteBillingReference(input: {
  readonly documentType: string;
  readonly reversedEntryName?: string | null;
  readonly reversedEntryDate?: string | null;
}): BillingReference | null {
  if (input.documentType !== 'credit_note') {
    return null;
  }
  return {
    id: input.reversedEntryName ?? '',
    issueDate: input.reversedEntryDate ?? '',
  };
}

/** The cac:BillingReference list for B4/S4/M4 final invoices (account_edi_xml_ubl_21_fr.py:115-125). */
export function getDownpaymentBillingReferences(
  profileId: string,
  downpaymentMoves: readonly { readonly name: string; readonly invoiceDate: string }[],
): BillingReference[] | null {
  if (!['B4', 'S4', 'M4'].includes(profileId)) {
    return null;
  }
  return downpaymentMoves.map((move) => ({ id: move.name, issueDate: move.invoiceDate }));
}

/**
 * cbc:DueDate of _add_invoice_header_nodes (account_edi_xml_ubl_21_fr.py:109-113):
 * for B2/S2/M2 invoices (credit notes are handled with the payment means).
 */
export function getInvoiceDueDate(input: {
  readonly profileId: string;
  readonly documentType: string;
  readonly paymentDate: string | null | undefined;
  readonly invoiceDate: string;
}): string | null {
  if (['B2', 'S2', 'M2'].includes(input.profileId) && input.documentType !== 'credit_note') {
    return input.paymentDate || input.invoiceDate;
  }
  return null;
}

/** The PaymentMeans due date for B2/S2/M2 credit notes (account_edi_xml_ubl_21_fr.py:154-168). */
export function getPaymentMeansDueDate(input: {
  readonly profileId: string;
  readonly documentType: string;
  readonly paymentDate: string | null | undefined;
  readonly invoiceDate: string;
}): string | null {
  if (input.documentType !== 'credit_note' || !['B2', 'S2', 'M2'].includes(input.profileId)) {
    return null;
  }
  return input.paymentDate || input.invoiceDate;
}

/** B2G header references (account_edi_xml_ubl_21_fr.py:127-137). */
export function getB2gHeaderReferences(input: {
  readonly buyerReference?: string | null;
  readonly purchaseOrderReference?: string | null;
}): { buyerReference?: UblNode; orderReference?: UblNode } {
  const result: { buyerReference?: UblNode; orderReference?: UblNode } = {};
  if (input.buyerReference) {
    result.buyerReference = { 'cbc:BuyerReference': { _text: input.buyerReference } };
  }
  if (input.purchaseOrderReference) {
    result.orderReference = {
      'cac:OrderReference': { 'cbc:ID': { _text: input.purchaseOrderReference } },
    };
  }
  return result;
}

/** _ubl_add_accounting_supplier_party_identification_nodes (account_edi_xml_ubl_21_fr.py:198-208). */
export function getTaxUnitPartyIdentificationNode(input: {
  readonly hasTaxUnit: boolean;
  readonly taxUnitSiren: string | null | undefined;
}): UblNode | null {
  if (!input.hasTaxUnit) {
    return null;
  }
  return { 'cbc:ID': { _text: input.taxUnitSiren ?? '', schemeID: '0231' } };
}
