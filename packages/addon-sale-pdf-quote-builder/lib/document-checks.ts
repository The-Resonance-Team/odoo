// Validation decisions of sale.pdf.form.field and quotation.document.
// Source: odoo-old/addons/sale_pdf_quote_builder/models/ (pinned Odoo 20
// checkout 67611077d3ee):
//   sale_pdf_form_field.py:
//     _check_form_field_name_follows_pattern        :50-74
//     _check_valid_and_existing_paths               :76-113
//     _check_document_type_and_document_linked_compatibility :116-135
//     _ensure_document_not_encrypted                :210-223
//   quotation_document.py:
//     _check_pdf_validity                          :62-72
//
// The messages are Odoo's English source strings: `env._` translation is not
// ported. PDF reading itself stays with the caller; these helpers decide from
// values it already read.

/** quotation_document._check_pdf_validity, first branch (`:66-69`). */
export const NON_PDF_HEADER_FOOTER_ERROR = 'Only PDF documents can be used as header or footer.';

/** sale_pdf_form_field._ensure_document_not_encrypted (`:218-222`). */
export const UNPROCESSABLE_PDF_ERROR =
  "It seems that we're not able to process this pdf inside a quotation. It is either encrypted, or encoded in a format we do not support.";

/** Python `^(\w|-)+$`: Odoo's Unicode \w is reduced to JavaScript's ASCII \w. */
const FORM_FIELD_NAME_PATTERN = /^(\w|-)+$/;

/** Python `^(\w|\.|-)+$`. */
const PATH_PATTERN = /^(\w|\.|-)+$/;

/**
 * _check_form_field_name_follows_pattern (`:50-74`): alphanumerics, hyphens
 * and underscores only, and a header/footer field never starts with
 * `sol_id_` (that prefix belongs to sale order line product documents).
 * Returns the English error message, or null when the name is valid.
 */
export function checkFormFieldName(name: string): string | null {
  if (!FORM_FIELD_NAME_PATTERN.test(name)) {
    return `Invalid form field name ${name}. It should only contain alphanumerics, hyphens or underscores.`;
  }
  if (name.startsWith('sol_id_')) {
    return `Invalid form field name ${name}. A form field name in a header or a footer can not start with "sol_id_".`;
  }
  return null;
}

/** The path pattern check of _check_valid_and_existing_paths (`:86-94`). */
export function checkPathPattern(path: string): string | null {
  if (!PATH_PATTERN.test(path)) {
    return `Invalid path ${path}. It should only contain alphanumerics, hyphens, underscores or points.`;
  }
  return null;
}

/** What the caller knows about one field while following a path. */
export interface FieldPathStep {
  /** Whether the field exists on the model at this step. */
  readonly exists: boolean;
  /** Model name, used in the error message (`:105-111`). */
  readonly modelName: string;
  /** Comodel of a relational field; null or absent for a non-relational one. */
  readonly comodel?: string | null;
}

/** Resolves the metadata of `fieldName` on `modelName`; the ORM is the caller's. */
export type FieldPathResolver = (modelName: string, fieldName: string) => FieldPathStep;

/**
 * The path walk of _check_valid_and_existing_paths (`:96-113`): every segment
 * must exist on the model reached so far, and every segment but the last must
 * be relational. The base model is sale.order for header/footer fields and
 * sale.order.line for product document fields (`:95-97`). Odoo also raises
 * when a mapped recordset is empty (`Model == []`), which depends on data;
 * this metadata walk does not model that.
 */
export function checkFieldPath(
  path: string,
  rootModel: string,
  resolve: FieldPathResolver,
): string | null {
  const patternError = checkPathPattern(path);
  if (patternError) return patternError;
  const segments = path.split('.');
  let modelName = rootModel;
  for (let index = 0; index < segments.length; index += 1) {
    const fieldName = segments[index] ?? '';
    const step = resolve(modelName, fieldName);
    if (!step.exists) {
      return `The field ${fieldName} doesn't exist on model ${step.modelName}`;
    }
    if (index !== segments.length - 1) {
      if (!step.comodel) {
        return 'Please use only relational fields until the last value of your path.';
      }
      modelName = step.comodel;
    }
  }
  return null;
}

/**
 * _check_document_type_and_document_linked_compatibility (`:116-135`): a
 * form field used by quotation documents may not be linked to product
 * documents, and the reverse.
 */
export function checkDocumentTypeCompatibility(input: {
  readonly documentType: string;
  readonly hasProductDocuments: boolean;
  readonly hasQuotationDocuments: boolean;
}): string | null {
  if (input.documentType === 'quotation_document' && input.hasProductDocuments) {
    return "A form field set as used in product documents can't be linked to a quotation document.";
  }
  if (input.documentType === 'product_document' && input.hasQuotationDocuments) {
    return "A form field set as used in quotation documents can't be linked to a product document.";
  }
  return null;
}

/**
 * _ensure_document_not_encrypted (`:210-223`): a PDF that is encrypted, or
 * that the reader cannot parse, is refused. Reading the bytes is the caller's;
 * `readFailed` covers Odoo's DependencyError and PdfReadError.
 */
export function checkDocumentProcessable(input: {
  readonly isEncrypted?: boolean;
  readonly readFailed?: boolean;
}): string | null {
  return input.isEncrypted || input.readFailed ? UNPROCESSABLE_PDF_ERROR : null;
}

/** What the caller read from a quotation document's attachment. */
export interface QuotationDocumentPdfInput {
  readonly hasRaw: boolean;
  readonly mimetype?: string | null;
  readonly isEncrypted?: boolean;
  readonly readFailed?: boolean;
}

/**
 * _check_pdf_validity (`:62-72`): a document with content must have a
 * mimetype ending in 'pdf' (`:65-69`) and must be processable (`:70-71`).
 * The first error wins, as the first branch raises.
 */
export function checkQuotationDocumentPdf(input: QuotationDocumentPdfInput): string | null {
  if (!input.hasRaw) return null;
  if (!(input.mimetype ?? '').endsWith('pdf')) return NON_PDF_HEADER_FOOTER_ERROR;
  return checkDocumentProcessable(input);
}
