// Public entry point: pure ports of the Odoo 20
// l10n_account_edi_ubl_cii_tests test helpers. Implementation lives in lib/
// and is private (packages/README.md). The ORM test fixtures (invoices,
// partners, taxes, journals) are not ported; docs/diff/
// l10n-account-edi-ubl-cii-tests.md maps every helper to ported, gap or out of
// scope.

export { XmlParseError, parseXml } from './lib/xml';
export type { XmlElement } from './lib/xml';
export {
  cloneXml,
  findAllByLocalName,
  findChildByLocalName,
  findChildText,
  localName,
  namespaceUri,
  removeXmlNode,
  serializeXml,
} from './lib/xml-tree';
export { XmlPathError, selectXmlNodes } from './lib/xml-path';
export { compareXmlTrees } from './lib/xml-compare';
export type { XmlMismatch } from './lib/xml-compare';
export { applyXpathSpecs, parseXpathSpecs } from './lib/xpath';
export type { ApplyXpathResult, XpathSpec } from './lib/xpath';
export {
  adaptExpectedEtreeToInstalledModules,
  L10N_FR_PDP_NOTE_SUBJECT_CODES,
} from './lib/expected-etree';
export type { InstalledModules } from './lib/expected-etree';
export {
  attachmentNameEndsWith,
  checkAttachmentEncoding,
  XML_UTF8_DECLARATION,
} from './lib/attachment';
export type { AttachmentContent, AttachmentEncodingCheck } from './lib/attachment';
export { recordValueMismatches, sameInvoiceMismatches } from './lib/record-values';
export type { RecordMismatch, RecordValues, SameInvoiceOptions } from './lib/record-values';
export { checkInvoiceAttachment } from './lib/invoice-attachment';
export type { InvoiceAttachmentCheck, InvoiceAttachmentInput } from './lib/invoice-attachment';
export { describeImportFile, unwrapAttachedDocument } from './lib/import-file';
export type { AttachedDocumentContent } from './lib/import-file';
export { checkDocumentValues, documentCurrencyCode, documentValue } from './lib/document-values';
export type { DocumentValueExpectation, DocumentValueMismatch } from './lib/document-values';

export {
  buildXpaths,
  ciiInvoiceXpaths,
  ciiRefundXpaths,
  ublInvoiceXpaths,
  ublRefundXpaths,
} from './lib/cases/export-xpaths';
export type { XpathKind } from './lib/cases/export-xpaths';
export { EXPORT_CASES, FILENAME_CASES } from './lib/cases/export-cases';
export type { ExportCase, FilenameCase } from './lib/cases/export-cases';
export { IMPORT_CASES } from './lib/cases/import-cases';
export type { ExpectedInvoiceValues, ImportCase, ImportMoveType } from './lib/cases/import-cases';
export { DOCUMENT_VALUE_CASES } from './lib/cases/document-value-cases';
export type { DocumentValueCase } from './lib/cases/document-value-cases';
