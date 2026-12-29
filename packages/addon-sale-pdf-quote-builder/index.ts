// Public entry point: pure ports of Odoo 20 sale_pdf_quote_builder behavior
// (PDF form field values and validation, attachment assembly decisions, form
// field mappings, quotation/product document plans and the quote builder
// widget JSON). Implementation lives in lib/ and is private
// (packages/README.md). PDF parsing and writing, ORM fields, relations,
// controllers, views, assets, QWeb and translations are not ported;
// docs/diff/sale_pdf_quote_builder.md maps every method to ported, gap or out
// of scope.

// Odoo domains shared by the search plans.
export type { Domain, DomainLeaf, DomainOperator } from './lib/domain';

// ir.actions.report._get_value_from_path: dynamic form field values.
export type { FieldPath, FieldValueFormat } from './lib/field-values';
export { formatFieldValue, formatFieldValues, splitFieldPath } from './lib/field-values';

// Constraints and document validation.
export type {
  FieldPathResolver,
  FieldPathStep,
  QuotationDocumentPdfInput,
} from './lib/document-checks';
export {
  checkDocumentProcessable,
  checkDocumentTypeCompatibility,
  checkFieldPath,
  checkFormFieldName,
  checkPathPattern,
  checkQuotationDocumentPdf,
  NON_PDF_HEADER_FOOTER_ERROR,
  UNPROCESSABLE_PDF_ERROR,
} from './lib/document-checks';

// ir.actions.report: PDF attachment assembly decisions.
export type { SaleAttachedDocument } from './lib/pdf-attachments';
export {
  ATTACHED_BEFORE_QUOTE,
  formFieldPrefix,
  INHERITABLE_TEXT_FIELD_KEYS,
  inheritableFormFieldKeys,
  mergeFormFieldFlags,
  MULTILINE_FORM_FLAG,
  partitionDocumentsForQuote,
  READONLY_FORM_FLAG,
  stripPdfExtension,
} from './lib/pdf-attachments';

// sale.pdf.form.field: mapping defaults and PDF field synchronisation.
export type {
  FormFieldSyncAssignment,
  FormFieldSyncCommand,
  FormFieldSyncPlan,
  MappedFormField,
} from './lib/form-fields';
export {
  BASIC_MAPPED_FORM_FIELDS,
  FORM_FIELD_DOCUMENT_TYPE_SELECTION,
  FORM_FIELD_ORDER,
  FORM_FIELD_UNIQUE_CONSTRAINT,
  planBasicMappedFormFields,
  planFormFieldSync,
} from './lib/form-fields';

// quotation.document and the sale.order plans that use it.
export type {
  DocumentType,
  QuotationDocumentTemplateChangeInput,
  TemplateDocumentRef,
  UploadTemplateRef,
} from './lib/quotation-document';
export {
  buildDefaultQuotationDocumentDomain,
  computeIsPdfQuoteBuilderAvailable,
  DOCUMENT_TYPE_SELECTION,
  filterAvailableQuotationDocuments,
  planQuotationDocumentsOnTemplateChange,
  planUploadDocumentValues,
  QUOTATION_DOCUMENT_DEFAULTS,
  QUOTATION_DOCUMENT_ORDER,
  shouldParseQuotationDocument,
} from './lib/quotation-document';

// product.document and sale.order.line: available/selected product documents.
export type { ProductDocumentAvailability, ProductDocumentGroup } from './lib/product-document';
export {
  assembleAvailableProductDocuments,
  buildAvailableProductDocumentDomain,
  filterSelectedProductDocuments,
  isAvailableProductDocument,
  shouldParseProductDocument,
} from './lib/product-document';

// sale.order.get_update_included_pdf_params and custom field values.
export type {
  CustomizablePdfDocumentMapping,
  CustomizablePdfMapping,
  IncludedPdfParams,
  IncludedPdfParamsInput,
  PdfDocumentRef,
  PdfDocumentType,
  PdfFileGroupParams,
  PdfFileParams,
  PdfFormFieldValue,
  PdfLineParams,
  PdfOrderLineRef,
} from './lib/order-params';
export {
  buildIncludedPdfParams,
  getCustomFormFieldValue,
  parseCustomizablePdfFormFields,
} from './lib/order-params';

// The custom content widget's JSON update.
export type {
  PdfFileGroupState,
  PdfFileState,
  PdfLineState,
  QuoteBuilderState,
} from './lib/quote-builder-widget';
export { buildCustomizablePdfFormFieldsJson } from './lib/quote-builder-widget';
