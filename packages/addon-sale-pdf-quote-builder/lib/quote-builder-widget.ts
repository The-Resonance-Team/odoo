// The custom content widget's JSON update.
// Source:
// odoo-old/addons/sale_pdf_quote_builder/static/src/js/custom_content_kanban_like_widget/
// custom_content_kanban_like_widget.js:52-88 (pinned Odoo 20 checkout
// 67611077d3ee), called by saveProductDocument (`:90-107`) and
// saveQuotationDocument (`:109-127`).
//
// The widget state is filled by get_update_included_pdf_params
// (`lib/order-params.ts`); this helper only rebuilds the stored JSON. Saving
// the x2many commands and updating the record stay with the caller.

import type {
  CustomizablePdfDocumentMapping,
  CustomizablePdfMapping,
  PdfFormFieldValue,
} from './order-params';

/** One document card's state: selected flag and edited custom field values. */
export interface PdfFileState {
  readonly id: bigint;
  readonly name: string;
  readonly isSelected: boolean;
  readonly customFormFields: readonly PdfFormFieldValue[];
}

export interface PdfFileGroupState {
  readonly files: readonly PdfFileState[];
}

export interface PdfLineState {
  readonly id: bigint;
  readonly files: readonly PdfFileState[];
}

/** The three groups of the widget state (`:26-31`). */
export interface QuoteBuilderState {
  readonly headers: PdfFileGroupState;
  readonly lines: readonly PdfLineState[];
  readonly footers: PdfFileGroupState;
}

/**
 * updateJson (`:52-88`): only selected documents are stored, keyed by
 * document id, with their name and the custom field name-value map. Line
 * documents are nested under their line id. The widget stringifies the result
 * before writing it to `customizable_pdf_form_fields`.
 */
export function buildCustomizablePdfFormFieldsJson(
  state: QuoteBuilderState,
): CustomizablePdfMapping {
  return {
    header: documentEntries(state.headers.files),
    line: Object.fromEntries(
      state.lines.map((line) => [idKey(line.id), documentEntries(line.files)]),
    ),
    footer: documentEntries(state.footers.files),
  };
}

function documentEntries(
  files: readonly PdfFileState[],
): Record<string, CustomizablePdfDocumentMapping> {
  return Object.fromEntries(
    files
      .filter((file) => file.isSelected)
      .map((file) => [
        idKey(file.id),
        {
          document_name: file.name,
          custom_form_fields: Object.fromEntries(
            file.customFormFields.map((formField) => [formField.name, formField.value]),
          ),
        },
      ]),
  );
}

function idKey(id: bigint): string {
  return id.toString();
}
