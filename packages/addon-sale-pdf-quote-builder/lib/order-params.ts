// sale.order.get_update_included_pdf_params and the custom form field lookup
// of ir.actions.report._get_custom_value_from_order.
// Source: odoo-old/addons/sale_pdf_quote_builder/models/ (pinned Odoo 20
// checkout 67611077d3ee):
//   sale_order.py: get_update_included_pdf_params           :87-182
//   ir_actions_report.py: _get_custom_value_from_order       :211-232
//
// The method is a pure shape builder once the caller supplies the documents,
// the order lines and the parsed JSON mapping; searches and access rights stay
// outside. `env._('Header')` and `env._('Footer')` are not translated: the
// labels default to the English source strings.

import { stripPdfExtension } from './pdf-attachments';

export type PdfDocumentType = 'header' | 'footer';

/** One `{name, value}` form field pair, as the widget reads it. */
export interface PdfFormFieldValue {
  readonly name: string;
  readonly value: string;
}

/** One document entry of the stored JSON mapping. */
export interface CustomizablePdfDocumentMapping {
  readonly document_name?: string;
  readonly custom_form_fields?: Readonly<Record<string, string>>;
}

/**
 * The `customizable_pdf_form_fields` JSON shape: header and footer by document
 * id, lines by line id then document id (`:104-160`).
 */
export interface CustomizablePdfMapping {
  readonly header?: Readonly<Record<string, CustomizablePdfDocumentMapping>>;
  readonly line?: Readonly<
    Record<string, Readonly<Record<string, CustomizablePdfDocumentMapping>>>
  >;
  readonly footer?: Readonly<Record<string, CustomizablePdfDocumentMapping>>;
}

/**
 * `(order.customizable_pdf_form_fields and json.loads(...)) or {}`
 * (`:95-97`): an empty or false field is an empty mapping. Invalid JSON
 * throws, like json.loads.
 */
export function parseCustomizablePdfFormFields(value?: string | null): CustomizablePdfMapping {
  if (!value) return {};
  return JSON.parse(value) as CustomizablePdfMapping;
}

/**
 * _get_custom_value_from_order (`:211-232`): the stored custom value of a
 * form field, read from the line mapping when a line is given, else from the
 * header or footer mapping of the document type. Missing entries are ''.
 */
export function getCustomFormFieldValue(input: {
  readonly existingMapping: CustomizablePdfMapping;
  readonly formFieldName: string;
  readonly documentId: bigint;
  readonly documentType?: PdfDocumentType;
  readonly orderLineId?: bigint | null;
}): string {
  const mapping = input.existingMapping;
  let documentMapping: CustomizablePdfDocumentMapping | undefined;
  if (input.orderLineId !== undefined && input.orderLineId !== null) {
    documentMapping = mapping.line?.[idKey(input.orderLineId)]?.[idKey(input.documentId)];
  } else if (input.documentType === 'header') {
    documentMapping = mapping.header?.[idKey(input.documentId)];
  } else {
    documentMapping = mapping.footer?.[idKey(input.documentId)];
  }
  return documentMapping?.custom_form_fields?.[input.formFieldName] ?? '';
}

/** One header/footer or product document as the params builder needs it. */
export interface PdfDocumentRef {
  readonly id: bigint;
  readonly name: string;
  /** document_type of a quotation document; product documents have none. */
  readonly documentType?: PdfDocumentType;
  /** Names of the document's form fields without a path (customizable). */
  readonly customFormFieldNames: readonly string[];
}

/** One sale order line with its available and selected product documents. */
export interface PdfOrderLineRef {
  readonly id: bigint;
  readonly label: string;
  readonly availableDocuments: readonly PdfDocumentRef[];
  readonly selectedDocumentIds: readonly bigint[];
}

export interface IncludedPdfParamsInput {
  readonly availableQuotationDocuments: readonly PdfDocumentRef[];
  readonly selectedQuotationDocuments: readonly PdfDocumentRef[];
  readonly orderLines: readonly PdfOrderLineRef[];
  readonly existingMapping: CustomizablePdfMapping;
  readonly headerLabel?: string;
  readonly footerLabel?: string;
}

/** The file shape the quote builder widget reads. */
export interface PdfFileParams {
  readonly id: bigint;
  readonly name: string;
  readonly is_selected: boolean;
  readonly custom_form_fields: readonly PdfFormFieldValue[];
}

export interface PdfFileGroupParams {
  readonly name: string;
  readonly files: readonly PdfFileParams[];
}

export interface PdfLineParams {
  readonly name: string;
  readonly id: bigint;
  readonly files: readonly PdfFileParams[];
}

export interface IncludedPdfParams {
  readonly headers: PdfFileGroupParams;
  readonly lines: readonly PdfLineParams[];
  readonly footers: PdfFileGroupParams;
}

/** `available_docs = available | selected`, keeping available order first. */
function mergeDocuments(
  available: readonly PdfDocumentRef[],
  selected: readonly PdfDocumentRef[],
): PdfDocumentRef[] {
  const merged = [...available];
  const seen = new Set(merged.map((document) => idKey(document.id)));
  for (const document of selected) {
    if (!seen.has(idKey(document.id))) {
      merged.push(document);
      seen.add(idKey(document.id));
    }
  }
  return merged;
}

/**
 * get_update_included_pdf_params (`:87-182`): the headers, lines and footers
 * of the quote builder tab, with each file's selection and stored custom field
 * values. Header/footer file names keep their name; line file names strip the
 * '.pdf' suffix (`:193`). Lines without an available document are dropped
 * (`:163-165`), and a line's name is its label's first line (`:126`).
 */
export function buildIncludedPdfParams(input: IncludedPdfParamsInput): IncludedPdfParams {
  const availableDocuments = mergeDocuments(
    input.availableQuotationDocuments,
    input.selectedQuotationDocuments,
  );
  const headerDocuments = availableDocuments.filter(
    (document) => document.documentType === 'header',
  );
  const footerDocuments = availableDocuments.filter(
    (document) => document.documentType !== 'header',
  );
  const selectedHeaderKeys = new Set(
    input.selectedQuotationDocuments
      .filter((document) => document.documentType === 'header')
      .map((document) => idKey(document.id)),
  );
  const selectedFooterKeys = new Set(
    input.selectedQuotationDocuments
      .filter((document) => !selectedHeaderKeys.has(idKey(document.id)))
      .map((document) => idKey(document.id)),
  );

  return {
    headers: {
      name: input.headerLabel ?? 'Header',
      files: headerDocuments.map((document) =>
        buildFileParams(document, selectedHeaderKeys.has(idKey(document.id)), input, {
          documentType: 'header',
        }),
      ),
    },
    lines: input.orderLines
      .filter((line) => line.availableDocuments.length > 0)
      .map((line) => {
        const selectedKeys = new Set(line.selectedDocumentIds.map(idKey));
        return {
          name: firstLine(line.label),
          id: line.id,
          files: line.availableDocuments.map((document) =>
            buildFileParams(document, selectedKeys.has(idKey(document.id)), input, {
              orderLineId: line.id,
              stripExtension: true,
            }),
          ),
        };
      }),
    footers: {
      name: input.footerLabel ?? 'Footer',
      files: footerDocuments.map((document) =>
        buildFileParams(document, selectedFooterKeys.has(idKey(document.id)), input, {
          documentType: 'footer',
        }),
      ),
    },
  };
}

function buildFileParams(
  document: PdfDocumentRef,
  isSelected: boolean,
  input: IncludedPdfParamsInput,
  options: {
    readonly documentType?: PdfDocumentType;
    readonly orderLineId?: bigint;
    readonly stripExtension?: boolean;
  },
): PdfFileParams {
  return {
    id: document.id,
    name: options.stripExtension ? stripPdfExtension(document.name) : document.name,
    is_selected: isSelected,
    custom_form_fields: document.customFormFieldNames.map((name) => ({
      name,
      value: getCustomFormFieldValue({
        existingMapping: input.existingMapping,
        formFieldName: name,
        documentId: document.id,
        documentType: options.documentType,
        orderLineId: options.orderLineId,
      }),
    })),
  };
}

/** Python str.splitlines line boundaries, including the control characters. */
const PYTHON_LINE_BREAKS = new Set([
  '\n',
  '\r',
  '\u000b',
  '\u000c',
  '\u001c',
  '\u001d',
  '\u001e',
  '\u0085',
  '\u2028',
  '\u2029',
]);

/** Python `str.splitlines()[0]`. */
function firstLine(text: string): string {
  for (let index = 0; index < text.length; index += 1) {
    if (PYTHON_LINE_BREAKS.has(text[index] ?? '')) return text.slice(0, index);
  }
  return text;
}

function idKey(id: bigint): string {
  return id.toString();
}
