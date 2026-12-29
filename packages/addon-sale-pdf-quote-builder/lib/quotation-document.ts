// quotation.document decisions and the sale.order onchange/search plans that
// use them.
// Source: odoo-old/addons/sale_pdf_quote_builder/models/ (pinned Odoo 20
// checkout 67611077d3ee):
//   quotation_document.py:
//     document_type, active, sequence, add_by_default  :23-53
//     _compute_form_field_ids                          :74-85
//   sale_order.py:
//     _default_quotation_document_ids                   :11-16
//     _compute_available_quotation_document_ids         :39-56
//     _compute_is_pdf_quote_builder_available           :58-70
//     _onchange_sale_order_template_id                  :72-85
//   controllers/quotation_document.py:
//     upload_document (company decision)                :21-49
//
// Searches, writes and HTTP handling stay with the caller.

import type { Domain } from './domain';

/** document_type selection (`:23-28`), in source order. */
export const DOCUMENT_TYPE_SELECTION = [
  { value: 'header', label: 'Header' },
  { value: 'footer', label: 'Footer' },
] as const;

export type DocumentType = (typeof DOCUMENT_TYPE_SELECTION)[number]['value'];

/** Field defaults (`:29-33`, `:49-53`). */
export const QUOTATION_DOCUMENT_DEFAULTS = {
  documentType: 'header',
  active: true,
  sequence: 10,
  addByDefault: false,
} as const;

/** _order = "document_type desc, sequence, name" (`:13`). */
export const QUOTATION_DOCUMENT_ORDER = 'document_type desc, sequence, name';

/** _compute_form_field_ids (`:74-85`): only documents with content are parsed. */
export function shouldParseQuotationDocument(input: { readonly hasRaw: boolean }): boolean {
  return input.hasRaw;
}

/**
 * The filter of _compute_available_quotation_document_ids (`:39-56`): a
 * document with no template is available to every order; one with templates
 * only to orders using one of them. `templateId` is null when the order has
 * no template. The company domain and the sudo read are the caller's.
 */
export function filterAvailableQuotationDocuments<
  T extends { readonly quotationTemplateIds: readonly bigint[] },
>(documents: readonly T[], templateId: bigint | null): T[] {
  return documents.filter(
    (document) =>
      document.quotationTemplateIds.length === 0 ||
      (templateId !== null && document.quotationTemplateIds.includes(templateId)),
  );
}

/**
 * _compute_is_pdf_quote_builder_available (`:58-70`): the tab is shown when
 * any header/footer or any product document is available.
 */
export function computeIsPdfQuoteBuilderAvailable(
  availableQuotationDocumentCount: number,
  availableProductDocumentCount: number,
): boolean {
  return availableQuotationDocumentCount > 0 || availableProductDocumentCount > 0;
}

/** The template-linked fields the onchange reads. */
export interface TemplateDocumentRef {
  readonly id: bigint;
  readonly companyId: bigint | null;
  readonly addByDefault: boolean;
}

export interface QuotationDocumentTemplateChangeInput {
  readonly selectedIds: readonly bigint[];
  readonly availableIds: readonly bigint[];
  /** quotation_document_ids of the newly selected template. */
  readonly templateDocuments: readonly TemplateDocumentRef[];
  readonly companyId: bigint;
}

/**
 * _onchange_sale_order_template_id (`:72-85`): selected documents that are no
 * longer available are dropped (`:79`), then the template's default
 * documents are added when they are company-less or of the order's company
 * and marked add by default (`:81-85`). Order is preserved and duplicates
 * are not added.
 */
export function planQuotationDocumentsOnTemplateChange(
  input: QuotationDocumentTemplateChangeInput,
): bigint[] {
  const selected = input.selectedIds.filter((id) => input.availableIds.includes(id));
  for (const document of input.templateDocuments) {
    const companyMatches = document.companyId === null || document.companyId === input.companyId;
    if (companyMatches && document.addByDefault && !selected.includes(document.id)) {
      selected.push(document.id);
    }
  }
  return selected;
}

/**
 * _default_quotation_document_ids (`:11-16`): the documents of the company
 * domain, not restricted to a template, marked add by default. The company
 * domain (`_check_company_domain`) is the caller's.
 */
export function buildDefaultQuotationDocumentDomain(companyDomain: Domain = []): Domain {
  return [...companyDomain, ['quotation_template_ids', '=', false], ['add_by_default', '=', true]];
}

/** The template fields the upload controller reads. */
export interface UploadTemplateRef {
  readonly id: bigint;
  readonly companyId: bigint | null;
}

/**
 * The company decision of upload_document (`:22-32`): a document uploaded
 * for a sale order template takes the template's company (which may be none)
 * and is linked to it; otherwise it takes the current company.
 */
export function planUploadDocumentValues(input: {
  readonly template?: UploadTemplateRef | null;
  readonly companyId: bigint;
}): { companyId: bigint | null; quotationTemplateIds?: bigint[] } {
  if (input.template) {
    return {
      companyId: input.template.companyId,
      quotationTemplateIds: [input.template.id],
    };
  }
  return { companyId: input.companyId };
}
