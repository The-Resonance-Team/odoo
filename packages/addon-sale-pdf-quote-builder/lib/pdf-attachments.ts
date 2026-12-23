// Decisions of the PDF report assembly in ir.actions.report.
// Source: odoo-old/addons/sale_pdf_quote_builder/models/ir_actions_report.py
// (pinned Odoo 20 checkout 67611077d3ee):
//   _get_product_documents_before_and_after_quote :88-93
//   _add_documents_to_writer (prefix)             :96-119
//   _add_pages_to_writer (flags and inheritance)  :234-287
//
// Reading and writing PDF bytes is out of scope: the caller parses the pages,
// annots and parent fields and applies the decisions returned here.

/** attached_on_sale values whose documents precede the quotation (`:90-92`). */
export const ATTACHED_BEFORE_QUOTE = ['hidden', 'shown_on_product_page'] as const;

/** The part of a product document this decision needs. */
export interface SaleAttachedDocument {
  /** 'hidden', 'quotation', 'sale_order' or 'shown_on_product_page'. */
  readonly attachedOnSale?: string | null;
}

/**
 * _get_product_documents_before_and_after_quote (`:88-93`): documents only
 * shared on the product page or never shared go before the quotation, the
 * rest after it.
 */
export function partitionDocumentsForQuote<T extends SaleAttachedDocument>(
  documents: readonly T[],
): { beforeQuote: T[]; afterQuote: T[] } {
  const beforeQuote: T[] = [];
  const afterQuote: T[] = [];
  for (const document of documents) {
    if ((ATTACHED_BEFORE_QUOTE as readonly string[]).includes(document.attachedOnSale ?? '')) {
      beforeQuote.push(document);
    } else {
      afterQuote.push(document);
    }
  }
  return { beforeQuote, afterQuote };
}

/**
 * The form field prefix of _update_mapping_and_add_pages_to_writer
 * (`:113-117`): a product document is prefixed with its sale order line and
 * document ids, a header or footer with its document id. `orderLineId` is
 * absent exactly when the document is a quotation document.
 */
export function formFieldPrefix(input: {
  readonly documentId: bigint;
  readonly orderLineId?: bigint | null;
}): string {
  if (input.orderLineId === undefined || input.orderLineId === null) {
    return `quotation_document_id_${input.documentId}__`;
  }
  return `sol_id_${input.orderLineId}_product_document_id_${input.documentId}__`;
}

/** `readonly_flag = 1`: the 1st bit of the form flags (`:271`). */
export const READONLY_FORM_FLAG = 1;

/** `multiline_flag = 1 << 12`: the 13th bit (`:272`). */
export const MULTILINE_FORM_FLAG = 1 << 12;

/**
 * `new_flags = form_flags | readonly_flag | multiline_flag` (`:271-273`):
 * every text field becomes read-only and multiline.
 */
export function mergeFormFieldFlags(formFlags: number): number {
  return formFlags | READONLY_FORM_FLAG | MULTILINE_FORM_FLAG;
}

/** Inherited keys worth flattening before dropping /Parent (`:254`, `:277-283`). */
export const INHERITABLE_TEXT_FIELD_KEYS = ['/FT', '/DA', '/Q'] as const;

/**
 * The parent keys to copy onto a field: those the parent has and the field
 * lacks (`:277-283`), restricted to the inheritable set and returned in that
 * set's order for a deterministic result.
 */
export function inheritableFormFieldKeys(
  fieldKeys: Iterable<string>,
  parentKeys: Iterable<string>,
): string[] {
  const field = new Set(fieldKeys);
  const parent = new Set(parentKeys);
  return INHERITABLE_TEXT_FIELD_KEYS.filter((key) => parent.has(key) && !field.has(key));
}

/**
 * Python `name.rstrip('.pdf')` as used for product document names (`:193`):
 * rstrip takes a character set, not a suffix, so it strips any trailing '.',
 * 'p', 'd' or 'f' ('file.pd' becomes 'file').
 */
export function stripPdfExtension(name: string): string {
  let end = name.length;
  while (end > 0 && '.pdf'.includes(name[end - 1] ?? '')) {
    end -= 1;
  }
  return name.slice(0, end);
}
