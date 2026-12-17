// Pure ports of the account.move.send UBL/CII attachment decisions of Odoo 20.
// Source: odoo-old/addons/account_edi_ubl_cii/models/
//   account_edi_common._get_document_type_code_vals :270-271
//   account_edi_xml_cii_facturx._get_scheduled_delivery_time :111-114
//   account_edi_xml_cii_facturx._get_invoicing_period :116-119
//   account_move._need_ubl_cii_xml             :329-333
//   account_move_send._get_invoice_extra_attachments :96-112
//   account_move_send._needs_ubl_postprocessing :265-267

export interface DocumentTypeCodeVals {
  readonly attrs: Record<string, never>;
  readonly value: null;
}

/** _get_document_type_code_vals (account_edi_common.py:270-271): no document type code by default. */
export function getDocumentTypeCodeVals(): DocumentTypeCodeVals {
  return { attrs: {}, value: null };
}

/** _get_scheduled_delivery_time (account_edi_xml_cii_facturx.py:111-114): delivery date or invoice date. */
export function getScheduledDeliveryTime(
  deliveryDate: string | null | undefined,
  invoiceDate: string | null | undefined,
): string | null {
  return deliveryDate ?? invoiceDate ?? null;
}

/** _get_invoicing_period (account_edi_xml_cii_facturx.py:116-119): the invoice date alone. */
export function getInvoicingPeriod(
  invoiceDate: string | null | undefined,
): readonly (string | null)[] {
  return [invoiceDate ?? null];
}

export interface NeedUblCiiXmlInput {
  readonly hasXmlAttachment: boolean;
  readonly isSaleDocument: boolean;
  readonly isExportableAsSelfInvoice: boolean;
  readonly invoiceEdiFormat: string | null | undefined;
  readonly ublCiiFormats: readonly string[];
}

/**
 * _need_ubl_cii_xml (account_move.py:329-333): no XML yet, a sale document or
 * an exportable self invoice, and a UBL/CII format.
 */
export function needUblCiiXml(input: NeedUblCiiXmlInput): boolean {
  return (
    !input.hasXmlAttachment &&
    (input.isSaleDocument || input.isExportableAsSelfInvoice) &&
    Boolean(input.invoiceEdiFormat && input.ublCiiFormats.includes(input.invoiceEdiFormat))
  );
}

export interface UblStandaloneAttachmentInput {
  readonly hasUblXml: boolean;
  readonly invoiceEdiFormat: string | null | undefined;
  readonly xmlEmbeddedInPdf: boolean;
}

/**
 * _get_invoice_extra_attachments (account_move_send.py:96-112): the standalone
 * XML is kept unless the PDF already embeds it for Factur-X/ZUGFeRD.
 */
export function shouldAttachUblXmlStandalone(input: UblStandaloneAttachmentInput): boolean {
  if (!input.hasUblXml) {
    return false;
  }
  return !(
    (input.invoiceEdiFormat === 'facturx' || input.invoiceEdiFormat === 'zugferd') &&
    input.xmlEmbeddedInPdf
  );
}

/** _needs_ubl_postprocessing (account_move_send.py:265-267). */
export function needsUblPostprocessing(input: {
  readonly hasUblCiiXmlOptions: boolean;
  readonly ublCiiFormat?: string | null;
}): boolean {
  return (
    input.hasUblCiiXmlOptions &&
    input.ublCiiFormat !== 'facturx' &&
    input.ublCiiFormat !== 'zugferd'
  );
}
