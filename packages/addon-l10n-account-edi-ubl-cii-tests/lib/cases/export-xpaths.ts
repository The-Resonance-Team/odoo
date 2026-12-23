// The xpath fixture patches of the Odoo 20 UBL/CII export tests, transcribed
// from their test files and built as strings for with_applied_xpath.
//
// The dynamic values (the invoice id, the payment id, the PDF filename) are
// replaced with ___ignore___, so the exact filename only needs to be a string.

const CBC_NS = 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2';
const RAM_NS = 'urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100';

export type XpathKind = 'ubl_invoice' | 'ubl_refund' | 'cii_invoice' | 'cii_refund';

function replaceSpec(expr: string, element: string): string {
  return `<xpath expr="${expr}" position="replace">${element}</xpath>`;
}

function ignoreCbc(tag: string): string {
  return `<cbc:${tag} xmlns:cbc="${CBC_NS}">___ignore___</cbc:${tag}>`;
}

function lineNumbers(lineCount: number): number[] {
  return Array.from({ length: lineCount }, (_, index) => index + 1);
}

function ignoreRam(tag: string): string {
  return `<ram:${tag} xmlns:ram="${RAM_NS}">___ignore___</ram:${tag}>`;
}

/**
 * The UBL invoice xpaths (test_xml_ubl_be.py test_export_import_invoice,
 * test_xml_ubl_de.py test_export_import_invoice_xrechnung,
 * test_xml_ubl_nl.py, test_xml_ubl_sg.py, test_xml_ubl_au.py).
 */
export function ublInvoiceXpaths(pdfFilename: string, lineCount = 3): string {
  return [
    replaceSpec("./*[local-name()='ID']", ignoreCbc('ID')),
    ...lineNumbers(lineCount).map((index) =>
      replaceSpec(
        `.//*[local-name()='InvoiceLine'][${index}]/*[local-name()='ID']`,
        ignoreCbc('ID'),
      ),
    ),
    replaceSpec(
      ".//*[local-name()='PaymentMeans']/*[local-name()='PaymentID']",
      ignoreCbc('PaymentID'),
    ),
    `<xpath expr=".//*[local-name()='AdditionalDocumentReference']/*[local-name()='Attachment']/*[local-name()='EmbeddedDocumentBinaryObject']" position="attributes">
      <attribute name="mimeCode">application/pdf</attribute>
      <attribute name="filename">${pdfFilename}</attribute>
    </xpath>`,
  ].join('\n');
}

/**
 * The UBL credit-note xpaths of the refund export tests. The Belgian test
 * writes ./*[local-name()='PaymentMeans'] instead of .//*; both locate the
 * same direct child of the root.
 */
export function ublRefundXpaths(pdfFilename: string, lineCount = 3): string {
  return [
    replaceSpec("./*[local-name()='ID']", ignoreCbc('ID')),
    ...lineNumbers(lineCount).map((index) =>
      replaceSpec(
        `.//*[local-name()='CreditNoteLine'][${index}]/*[local-name()='ID']`,
        ignoreCbc('ID'),
      ),
    ),
    replaceSpec(
      ".//*[local-name()='PaymentMeans']/*[local-name()='PaymentID']",
      ignoreCbc('PaymentID'),
    ),
    `<xpath expr=".//*[local-name()='AdditionalDocumentReference']/*[local-name()='Attachment']/*[local-name()='EmbeddedDocumentBinaryObject']" position="attributes">
      <attribute name="mimeCode">application/pdf</attribute>
      <attribute name="filename">${pdfFilename}</attribute>
    </xpath>`,
  ].join('\n');
}

/** The CII invoice xpaths (test_xml_cii_fr.py test_export_import_invoice). */
export function ciiInvoiceXpaths(): string {
  return [
    replaceSpec("./*[local-name()='ExchangedDocument']/*[local-name()='ID']", ignoreRam('ID')),
    replaceSpec(".//*[local-name()='IssuerAssignedID']", ignoreRam('IssuerAssignedID')),
    replaceSpec(".//*[local-name()='PaymentReference']", ignoreRam('PaymentReference')),
  ].join('\n');
}

/** The CII refund xpaths (test_xml_cii_fr.py test_export_import_refund). */
export function ciiRefundXpaths(): string {
  return [
    replaceSpec("./*[local-name()='ExchangedDocument']/*[local-name()='ID']", ignoreRam('ID')),
    replaceSpec(".//*[local-name()='IssuerAssignedID']", ignoreRam('IssuerAssignedID')),
  ].join('\n');
}

/** Build the xpath string of a kind; null when the test passes xpaths=None. */
export function buildXpaths(
  kind: XpathKind | null,
  pdfFilename: string,
  lineCount = 3,
): string | null {
  switch (kind) {
    case 'ubl_invoice':
      return ublInvoiceXpaths(pdfFilename, lineCount);
    case 'ubl_refund':
      return ublRefundXpaths(pdfFilename, lineCount);
    case 'cii_invoice':
      return ciiInvoiceXpaths();
    case 'cii_refund':
      return ciiRefundXpaths();
    case null:
      return null;
  }
}
