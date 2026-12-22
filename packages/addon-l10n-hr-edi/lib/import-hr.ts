// Pure ports of the CIUS HR import decisions of Odoo 20.
// Source: odoo-old/addons/l10n_hr_edi/models/account_move.py
//   _get_import_file_type          :155-165
// and odoo-old/addons/l10n_hr_edi/models/account_edi_xml_ubl_hr.py
//   _import_ubl_invoice_write_collected_values :385-401
//   _import_ubl_invoice_line_prepare_classified_tax_category_tax_values :403-408
//   _retrieve_rejection_reference :410-420
//
// The XML tree is reduced to the values the decisions read. The rejection
// reference uses a targeted element extraction instead of lxml; see the
// function comment for its limits.

import { HR_CUSTOMIZATION_ID } from './ubl-hr-document';

/** The builder model name returned for a CIUS HR file (account_move.py:163). */
export const HR_EDI_BUILDER = 'account.edi.xml.ubl_hr';

/**
 * _get_import_file_type (account_move.py:155-165): a file whose
 * CustomizationID is the CIUS HR one is a Croatian UBL file. Returns
 * undefined when the base account implementation classifies the file.
 */
export function getHrImportFileType(
  customizationId?: string | null,
): typeof HR_EDI_BUILDER | undefined {
  return customizationId === HR_CUSTOMIZATION_ID ? HR_EDI_BUILDER : undefined;
}

export interface HrProfileValues {
  readonly processType: string;
  readonly customerDefinedProcessName: string | null;
}

/**
 * _import_ubl_invoice_write_collected_values (account_edi_xml_ubl_hr.py:388-396):
 * the ProfileID is split into the process type (first three characters) and,
 * for P99, the custom process name after 'P99:'.
 */
export function parseHrProfileId(profileId?: string | null): HrProfileValues | undefined {
  if (!profileId) {
    return undefined;
  }
  const processType = profileId.slice(0, 3);
  if (processType === 'P99') {
    return { processType, customerDefinedProcessName: profileId.slice(4) };
  }
  return { processType: profileId, customerDefinedProcessName: null };
}

export interface HrImportValues {
  /** Values Odoo writes on the imported move. */
  readonly toWrite: Record<string, string | null>;
  /** tree.findtext('./{*}ID'), written on the addendum. */
  readonly addendumFiscalizationNumber: string | null;
}

/**
 * _import_ubl_invoice_write_collected_values (account_edi_xml_ubl_hr.py:385-401):
 * the profile values for the move and the document ID for the addendum. The
 * super() call and the ORM writes are the caller's.
 */
export function collectHrImportValues(
  profileId?: string | null,
  documentId?: string | null,
): HrImportValues {
  const toWrite: Record<string, string | null> = {};
  const profile = parseHrProfileId(profileId);
  if (profile) {
    toWrite.l10n_hr_process_type = profile.processType;
    toWrite.l10n_hr_customer_defined_process_name = profile.customerDefinedProcessName;
  }
  return { toWrite, addendumFiscalizationNumber: documentId ?? null };
}

/**
 * _import_ubl_invoice_line_prepare_classified_tax_category_tax_values
 * (account_edi_xml_ubl_hr.py:403-408): the presence of an
 * HRObracunPDVPoNaplati node in the line tax category makes the tax
 * cash-basis.
 */
export function hrTaxExigibility(hasHrCashBasisNode: boolean): 'on_payment' | 'on_invoice' {
  return hasHrCashBasisNode ? 'on_payment' : 'on_invoice';
}

export interface HrRejectionReferenceValues {
  /** The first seven characters after 'Electronic ID:'. */
  readonly originalDocumentId: string;
  /** The full StatusReason text. */
  readonly reason: string;
}

export type HrRejectionReference = HrRejectionReferenceValues | 'not_found' | null;

const XML_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeXmlEntities(text: string): string {
  return text.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (whole, entity: string) => {
    if (entity.startsWith('#x')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(2), 16));
    }
    if (entity.startsWith('#')) {
      return String.fromCodePoint(Number.parseInt(entity.slice(1), 10));
    }
    return XML_ENTITIES[entity] ?? whole;
  });
}

/** The text of the first <localName> element, ignoring its namespace prefix. */
function childElementText(xml: string, localName: string): string | undefined {
  const pattern = new RegExp(
    `<([A-Za-z0-9_.-]+:)?${localName}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[A-Za-z0-9_.-]+:)?${localName}>`,
  );
  const match = pattern.exec(xml);
  return match?.[2] === undefined ? undefined : decodeXmlEntities(match[2]);
}

/**
 * _retrieve_rejection_reference (account_edi_xml_ubl_hr.py:410-420): a
 * document whose StatusReasonCode is Rejected carries a StatusReason under
 * Response/Status naming the original document as 'Electronic ID: <id>'.
 * Returns the tuple values, 'not_found' when the marker exists without an
 * electronic id, and null (Odoo's False) when the marker is absent.
 *
 * Odoo parses with lxml and raises TypeError when StatusReason is missing; a
 * missing reason is reported as 'not_found' here. Element extraction is a
 * targeted scan, not a full XML parser: it ignores attributes and nesting
 * beyond the Response/Status path but decodes XML entities.
 */
export function retrieveHrRejectionReference(raw: string | Uint8Array): HrRejectionReference {
  const xml = typeof raw === 'string' ? raw : new TextDecoder().decode(raw);
  if (!xml.includes('Rejected</cbc:StatusReasonCode>')) {
    return null;
  }
  const response = childElementText(xml, 'Response');
  const status = response === undefined ? undefined : childElementText(response, 'Status');
  const reason = status === undefined ? undefined : childElementText(status, 'StatusReason');
  if (reason === undefined) {
    return 'not_found';
  }
  const marker = reason.indexOf('Electronic ID:');
  if (marker !== -1) {
    return { originalDocumentId: reason.slice(marker + 15, marker + 22), reason };
  }
  return 'not_found';
}
