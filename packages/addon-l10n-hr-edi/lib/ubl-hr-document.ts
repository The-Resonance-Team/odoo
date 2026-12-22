// Pure ports of the CIUS HR document values and export decisions of Odoo 20.
// Source: odoo-old/addons/l10n_hr_edi/models/account_edi_xml_ubl_hr.py
//   _export_invoice_filename                        :15-16
//   _get_document_template                          :22-56
//   _get_document_nsmap                             :58-63
//   _invoice_constraints_eracun_new                 :76-103
//   _ubl_add_id_node                                :111-119
//   _ubl_add_customization_id_node                  :121-124
//   _ubl_add_profile_id_node                        :126-137
//   _ubl_add_copy_indicator_node                    :139-148
//   _ubl_add_issue_date_node                        :150-161
//   _ubl_add_invoice_type_code_node                 :163-174
//   _ubl_add_credit_note_type_code_node             :176-191
//   _ubl_add_billing_reference_nodes                :193-208
//
// Odoo writes into a vals dict and a document_node tree; here each decision
// returns the value it would write. The base node from super() is the
// caller's (account_edi_ubl_cii); only the Croatian overrides are ported.

import type { MoveType } from '@odoo/addon-account';
import type { XmlNode } from '@odoo/addon-account-edi-ubl-cii';

import { pythonStr } from './python-compat';

/** The CIUS HR customization id (account_edi_xml_ubl_hr.py:124, 151, 161). */
export const HR_CUSTOMIZATION_ID =
  'urn:cen.eu:en16931:2017#compliant#urn:mfin.gov.hr:cius-2025:1.0#conformant#urn:mfin.gov.hr:ext-2025:1.0';

/** The hrextac namespace (account_edi_xml_ubl_hr.py:61). */
export const HR_EXTENSION_NAMESPACE = 'urn:mfin.gov.hr:schema:xsd:HRExtensionAggregateComponents-1';

/** _ubl_add_copy_indicator_node (account_edi_xml_ubl_hr.py:139-148). */
export const HR_COPY_INDICATOR = 'false';

/**
 * _export_invoice_filename (account_edi_xml_ubl_hr.py:15-16): the move name
 * with slashes replaced, suffixed by _ubl_hr.xml.
 */
export function exportHrInvoiceFilename(invoiceName: string): string {
  return `${invoiceName.replaceAll('/', '_')}_ubl_hr.xml`;
}

/**
 * The extension template of _get_document_template
 * (account_edi_xml_ubl_hr.py:23-52): the HRFISK20Data shape the document
 * writer fills with the values built in addHrExtensionNode.
 */
export function hrExtensionTemplate(): XmlNode {
  return {
    'ext:UBLExtension': {
      'ext:ExtensionContent': {
        'hrextac:HRFISK20Data': {
          'hrextac:HRObracunPDVPoNaplati': {},
          'hrextac:HRTaxTotal': {
            'cbc:TaxAmount': {},
            'hrextac:HRTaxSubtotal': {
              'cbc:TaxableAmount': {},
              'cbc:TaxAmount': {},
              'hrextac:HRTaxCategory': {
                'cbc:ID': {},
                'cbc:Name': {},
                'cbc:Percent': {},
                'cbc:TaxExemptionReasonCode': {},
                'cbc:TaxExemptionReason': {},
                'hrextac:HRTaxScheme': {
                  'cbc:ID': {},
                },
              },
            },
          },
          'hrextac:HRLegalMonetaryTotal': {
            'cbc:TaxExclusiveAmount': {},
            'hrextac:OutOfScopeOfVATAmount': {},
          },
        },
      },
    },
  };
}

/**
 * _get_document_nsmap (account_edi_xml_ubl_hr.py:58-63): the base namespace
 * map plus hrextac.
 */
export function getHrDocumentNsmap(
  baseNsmap: Readonly<Record<string, string>>,
): Record<string, string> {
  return { ...baseNsmap, hrextac: HR_EXTENSION_NAMESPACE };
}

/**
 * _get_document_template (account_edi_xml_ubl_hr.py:22-56): the base
 * document template with ext:UBLExtensions replaced by the Croatian
 * extension shape.
 */
export function getHrDocumentTemplate(baseTemplate: XmlNode): XmlNode {
  return { ...baseTemplate, 'ext:UBLExtensions': hrExtensionTemplate() };
}

/** _ubl_add_id_node (account_edi_xml_ubl_hr.py:111-119): the fiscalization number. */
export function hrDocumentId(fiscalizationNumber?: string | null): string | null {
  return fiscalizationNumber ?? null;
}

/**
 * _ubl_add_profile_id_node (account_edi_xml_ubl_hr.py:126-137): the process
 * type, written as P99:<custom name> for P99. Odoo interpolates the raw ORM
 * value, so an unset name renders as False (pythonStr).
 */
export function hrProfileId(
  processType?: string | null,
  customerDefinedProcessName?: string | null,
): string | null {
  if (processType === 'P99') {
    return `P99:${pythonStr(customerDefinedProcessName ?? false)}`;
  }
  return processType ?? null;
}

/**
 * _ubl_add_issue_date_node (account_edi_xml_ubl_hr.py:150-161): split the
 * addendum sending time into the UBL issue date and issue time.
 *
 * Odoo calls fields.Datetime.to_string on a datetime object (UTC, naive).
 * Here an ISO string or a Date is normalized the same way: date first, time
 * second, with midnight when no time is present. A value that cannot be split
 * raises like Odoo's tuple unpacking.
 */
export function splitHrIssueDateTime(value: string | Date): [string, string] {
  if (value instanceof Date) {
    const iso = value.toISOString();
    return [iso.slice(0, 10), iso.slice(11, 19)];
  }
  const match = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}:\d{2}))?/.exec(value);
  if (!match) {
    throw new Error(`Could not split the issue datetime: ${value}`);
  }
  return [match[1] as string, match[2] ?? '00:00:00'];
}

/** _ubl_add_invoice_type_code_node (account_edi_xml_ubl_hr.py:163-174). */
export function hrInvoiceTypeCode(
  processType?: string | null,
  moveType?: MoveType | null,
): '386' | undefined {
  if (['P4', 'P6'].includes(processType ?? '') && moveType === 'out_invoice') {
    return '386';
  }
  return undefined;
}

/** _ubl_add_credit_note_type_code_node (account_edi_xml_ubl_hr.py:176-191). */
export function hrCreditNoteTypeCode(
  processType?: string | null,
  moveType?: MoveType | null,
): '386' | '381' | '384' | undefined {
  if (['P4', 'P6'].includes(processType ?? '') && moveType === 'out_refund') {
    return '386';
  }
  if (processType === 'P9') {
    return '381';
  }
  if (processType === 'P10') {
    return '384';
  }
  return undefined;
}

export interface HrBillingReferenceInput {
  readonly moveType: MoveType;
  /** account.move.reversed_entry_id. */
  readonly reversedEntryId?: number | null;
  /** account.move.ref. */
  readonly ref?: string | null;
  /** reversed_entry_id.invoice_date. */
  readonly reversedInvoiceDate?: string | null;
}

/**
 * _ubl_add_billing_reference_nodes (account_edi_xml_ubl_hr.py:193-208): a
 * refund with a reversed entry references the original invoice id and issue
 * date. Returns undefined when Odoo leaves the base nodes untouched.
 */
export function hrBillingReference(input: HrBillingReferenceInput): XmlNode[] | undefined {
  if (!input.moveType.includes('refund') || !input.reversedEntryId) {
    return undefined;
  }
  return [
    {
      'cac:InvoiceDocumentReference': {
        'cbc:ID': { _text: input.ref ?? null },
        'cbc:IssueDate': { _text: input.reversedInvoiceDate ?? null },
      },
    },
  ];
}

export interface HrInvoiceConstraintsInput {
  /** vals['document_type']. */
  readonly documentType: string;
  /** vals['document_node']['cac:PaymentMeans'], reduced to the payee account id. */
  readonly paymentMeans: readonly { readonly payeeAccountId?: string | null }[];
  readonly amountResidual: number;
  readonly invoiceDateDue?: string | null;
  readonly sellerEmail?: string | null;
  readonly buyerEmail?: string | null;
  /** Every cac:PartyTaxScheme/cbc:CompanyID text of the buyer party. */
  readonly buyerTaxSchemeCompanyIds: readonly (string | null)[];
  readonly sellerContactName?: string | null;
  readonly sellerContactId?: string | null;
}

/**
 * _invoice_constraints_eracun_new (account_edi_xml_ubl_hr.py:76-103): the
 * Croatian eRacun checks on an invoice or credit note. Each entry is the
 * constraint key mapped to Odoo's message, or null when it passes; the
 * seller/buyer group entries are always present, as in Odoo.
 */
export function hrInvoiceConstraints(
  input: HrInvoiceConstraintsInput,
): Record<string, string | null> {
  const constraints: Record<string, string | null> = {};
  if (!['invoice', 'credit_note'].includes(input.documentType)) {
    return constraints;
  }
  for (const node of input.paymentMeans) {
    if (
      node.payeeAccountId !== null &&
      node.payeeAccountId !== undefined &&
      [...node.payeeAccountId].some((char) => /\s/.test(char))
    ) {
      constraints.ubl_hr_br_1 =
        'HR-BR-1: The account number must not contain whitespace characters.';
    }
  }
  if (input.amountResidual > 0 && !input.invoiceDateDue) {
    constraints.ubl_hr_br_4 =
      'HR-BT-4: In the case of a positive amount due for payment (BT-115), the payment due date (BT-9) must be specified.';
  }
  constraints.ubl_hr_br_7_seller_email_required = input.sellerEmail
    ? null
    : "The Seller's e-mail must be provided.";
  constraints.ubl_hr_br_10_buyer_email_required = input.buyerEmail
    ? null
    : "The Buyer's e-mail must be provided.";
  constraints.ubl_hr_br_s_buyer_vat_required = input.buyerTaxSchemeCompanyIds.some(
    (companyId) => !companyId,
  )
    ? "The invoice must contain the Customer's VAT identification number (BT-48)."
    : null;
  constraints.ubl_hr_br_37_operator_label_required = input.sellerContactName
    ? null
    : 'The invoice must contain the Operator Label (HR-BT-4).';
  constraints.ubl_hr_br_9_operator_oib_required = input.sellerContactId
    ? null
    : 'The invoice must contain the Operator OIB (HR-BT-5).';
  return constraints;
}
