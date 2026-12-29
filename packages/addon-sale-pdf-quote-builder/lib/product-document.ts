// product.document and sale.order.line document decisions.
// Source: odoo-old/addons/sale_pdf_quote_builder/models/ (pinned Odoo 20
// checkout 67611077d3ee):
//   product_document.py:
//     _compute_form_field_ids                     :20-33
//   sale_order_line.py:
//     _onchange_product                           :29-37
//     _compute_available_product_document_ids     :39-64
//
// The read_group query and the relation assignments stay with the caller.

import type { Domain } from './domain';

/**
 * _compute_form_field_ids (`:20-33`): a product document is parsed when it
 * has content and its mimetype ends in 'pdf' (`:26-28`).
 */
export function shouldParseProductDocument(input: {
  readonly hasRaw: boolean;
  readonly mimetype?: string | null;
}): boolean {
  return input.hasRaw && (input.mimetype ?? '').endsWith('pdf');
}

/** The fields the availability domain constrains. */
export interface ProductDocumentAvailability {
  readonly type?: string | null;
  readonly fileSize?: number | null;
  readonly mimetype?: string | null;
}

/**
 * The three leaf conditions of _compute_available_product_document_ids
 * (`:44-48`): a stored binary attachment of a non-zero size with the PDF
 * mimetype.
 */
export function isAvailableProductDocument(document: ProductDocumentAvailability): boolean {
  return (
    document.type === 'binary' &&
    (document.fileSize ?? 0) > 0 &&
    document.mimetype === 'application/pdf'
  );
}

/**
 * The domain of _compute_available_product_document_ids (`:44-56`): the
 * availability leaves, then product.product documents of the line's product
 * or product.template documents of its template.
 */
export function buildAvailableProductDocumentDomain(input: {
  readonly productIds: readonly bigint[];
  readonly templateIds: readonly bigint[];
}): Domain {
  return [
    ['type', '=', 'binary'],
    ['file_size', '>', 0],
    ['mimetype', '=', 'application/pdf'],
    '|',
    '&',
    ['res_model', '=', 'product.product'],
    ['res_id', 'in', input.productIds],
    '&',
    ['res_model', '=', 'product.template'],
    ['res_id', 'in', input.templateIds],
  ];
}

/** One read_group row of the availability query. */
export interface ProductDocumentGroup {
  readonly resModel: string;
  readonly resId: bigint;
  readonly sequence: number;
  readonly ids: readonly bigint[];
}

/**
 * The assembly of _compute_available_product_document_ids (`:58-64`): rows
 * are grouped by (res_model, res_id) keeping their read_group order, then the
 * line takes its product.product documents followed by its product.template
 * documents. `res_model, sequence` is the query's order, so it is the
 * caller's row order.
 */
export function assembleAvailableProductDocuments(
  groups: readonly ProductDocumentGroup[],
  input: { readonly productId: bigint | null; readonly templateId: bigint | null },
): bigint[] {
  const byRecord = new Map<string, bigint[]>();
  for (const group of groups) {
    const key = `${group.resModel}:${group.resId}`;
    const ids = byRecord.get(key) ?? [];
    ids.push(...group.ids);
    byRecord.set(key, ids);
  }
  const productDocuments =
    input.productId === null ? [] : (byRecord.get(`product.product:${input.productId}`) ?? []);
  const templateDocuments =
    input.templateId === null ? [] : (byRecord.get(`product.template:${input.templateId}`) ?? []);
  return [...productDocuments, ...templateDocuments];
}

/**
 * _onchange_product (`:29-37`): the selected documents still available for
 * the new product, in their selection order.
 */
export function filterSelectedProductDocuments(
  selectedIds: readonly bigint[],
  availableIds: readonly bigint[],
): bigint[] {
  return selectedIds.filter((id) => availableIds.includes(id));
}
