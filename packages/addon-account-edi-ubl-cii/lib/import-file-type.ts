// Pure port of the UBL/CII import file identification of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/account_move.py:214-242
//
// The XML tree is reduced to the values the decision reads.

export interface ImportFileDescriptor {
  readonly isAttachedDocument: boolean;
  readonly isCrossIndustryInvoice: boolean;
  readonly customizationId?: string | null;
  readonly ublVersionId?: string | null;
}

export type UblCiiImportFileType =
  | 'account.edi.xml.ubl.attached_document'
  | 'account.edi.xml.cii'
  | 'account.edi.xml.ubl_de'
  | 'account.edi.xml.ubl_nl'
  | 'account.edi.xml.ubl_a_nz'
  | 'account.edi.xml.ubl_sg'
  | 'account.edi.xml.ubl_bis3'
  | 'account.edi.xml.ubl_20'
  | 'account.edi.xml.ubl_21'
  | null;

/**
 * _get_import_file_type (account_move.py:214-242): identifies the EDI model
 * of an imported XML from its root element, customization id and UBL version.
 * null means the caller falls back on the generic detection.
 */
export function classifyUblCiiImportFileType(file: ImportFileDescriptor): UblCiiImportFileType {
  if (file.isAttachedDocument) {
    return 'account.edi.xml.ubl.attached_document';
  }
  if (file.isCrossIndustryInvoice) {
    return 'account.edi.xml.cii';
  }
  const customizationId = file.customizationId;
  if (customizationId) {
    if (customizationId.includes('xrechnung')) {
      return 'account.edi.xml.ubl_de';
    }
    if (customizationId === 'urn:cen.eu:en16931:2017#compliant#urn:fdc:nen.nl:nlcius:v1.0') {
      return 'account.edi.xml.ubl_nl';
    }
    if (
      customizationId ===
      'urn:cen.eu:en16931:2017#conformant#urn:fdc:peppol.eu:2017:poacc:billing:international:aunz:3.0'
    ) {
      return 'account.edi.xml.ubl_a_nz';
    }
    if (
      customizationId ===
      'urn:cen.eu:en16931:2017#conformant#urn:fdc:peppol.eu:2017:poacc:billing:international:sg:3.0'
    ) {
      return 'account.edi.xml.ubl_sg';
    }
    if (
      customizationId ===
      'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0'
    ) {
      return 'account.edi.xml.ubl_bis3';
    }
  }
  if (file.ublVersionId === '2.0') {
    return 'account.edi.xml.ubl_20';
  }
  if (file.ublVersionId && ['2.1', '2.2', '2.3'].includes(file.ublVersionId)) {
    return 'account.edi.xml.ubl_21';
  }
  if (customizationId?.includes('urn:cen.eu:en16931:2017')) {
    return 'account.edi.xml.ubl_bis3';
  }
  return null;
}
