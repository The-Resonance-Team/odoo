// sale.pdf.form.field mappings and the PDF form field synchronisation.
// Source: odoo-old/addons/sale_pdf_quote_builder/models/sale_pdf_form_field.py
// (pinned Odoo 20 checkout 67611077d3ee):
//   _add_basic_mapped_form_fields                    :137-200
//   _create_or_update_form_fields_on_pdf_records     :225-250
//
// Creating and linking records is DML and stays with the caller: these
// helpers plan the values and commands.

export type FormFieldDocumentType = 'quotation_document' | 'product_document';

/** document_type selection (`:23-31`), in source order. */
export const FORM_FIELD_DOCUMENT_TYPE_SELECTION = [
  { value: 'quotation_document', label: 'Header/Footer' },
  { value: 'product_document', label: 'Product Document' },
] as const;

/** _order = "name" (`:15`). */
export const FORM_FIELD_ORDER = 'name';

/** The _unique_name_per_doc_type constraint (`:44-47`). */
export const FORM_FIELD_UNIQUE_CONSTRAINT = {
  fields: ['name', 'document_type'],
  message: 'Form field name must be unique for a given document type.',
} as const;

/** One field created by _add_basic_mapped_form_fields. */
export interface MappedFormField {
  readonly name: string;
  readonly documentType: FormFieldDocumentType;
  readonly path: string;
}

/**
 * The `mapped_form_fields` dictionary of _add_basic_mapped_form_fields
 * (`:139-187`), in its insertion order. The keys are the PDF form field
 * names; the values are the Odoo paths that fill them.
 */
export const BASIC_MAPPED_FORM_FIELDS: Readonly<
  Record<FormFieldDocumentType, readonly { readonly name: string; readonly path: string }[]>
> = {
  quotation_document: [
    { name: 'amount_total', path: 'amount_total' },
    { name: 'amount_untaxed', path: 'amount_untaxed' },
    { name: 'client_order_ref', path: 'client_order_ref' },
    { name: 'delivery_date', path: 'commitment_date' },
    { name: 'order_date', path: 'date_order' },
    { name: 'name', path: 'name' },
    { name: 'partner_id__name', path: 'partner_id.name' },
    { name: 'user_id__email', path: 'user_id.login' },
    { name: 'user_id__name', path: 'user_id.name' },
    { name: 'validity_date', path: 'validity_date' },
  ],
  product_document: [
    { name: 'amount_total', path: 'order_id.amount_total' },
    { name: 'amount_untaxed', path: 'order_id.amount_untaxed' },
    { name: 'client_order_ref', path: 'order_id.client_order_ref' },
    { name: 'delivery_date', path: 'order_id.commitment_date' },
    { name: 'description', path: 'name' },
    { name: 'discount', path: 'discount' },
    { name: 'name', path: 'order_id.name' },
    { name: 'partner_id__name', path: 'order_partner_id.name' },
    { name: 'price_unit', path: 'price_unit' },
    { name: 'product_sale_price', path: 'product_id.lst_price' },
    { name: 'quantity', path: 'product_uom_qty' },
    { name: 'tax_excl_price', path: 'price_subtotal' },
    { name: 'tax_incl_price', path: 'price_total' },
    { name: 'taxes', path: 'tax_ids' },
    { name: 'uom', path: 'product_uom_id.name' },
    { name: 'user_id__name', path: 'salesman_id.name' },
    { name: 'validity_date', path: 'order_id.validity_date' },
  ],
};

/**
 * The values created by _add_basic_mapped_form_fields (`:188-200`): when any
 * of the mapped names already exists, only the missing (document type, name)
 * pairs are added; otherwise every pair is added. `existing` is the set a
 * search over the mapped names returns (`:189-197`); unrelated fields passed
 * in are ignored.
 */
export function planBasicMappedFormFields(
  existing: readonly { readonly documentType: FormFieldDocumentType; readonly name: string }[],
): MappedFormField[] {
  const relevant = existing.filter((field) =>
    BASIC_MAPPED_FORM_FIELDS[field.documentType]?.some((mapped) => mapped.name === field.name),
  );
  const plan: MappedFormField[] = [];
  for (const documentType of Object.keys(BASIC_MAPPED_FORM_FIELDS) as FormFieldDocumentType[]) {
    for (const { name, path } of BASIC_MAPPED_FORM_FIELDS[documentType]) {
      if (
        relevant.length > 0 &&
        relevant.some((field) => field.documentType === documentType && field.name === name)
      ) {
        continue;
      }
      plan.push({ name, documentType, path });
    }
  }
  return plan;
}

/** One x2many command planned for a document's form field relation. */
export interface FormFieldSyncCommand {
  /** `create` a new sale.pdf.form.field, or `link` the existing one. */
  readonly command: 'create' | 'link';
  readonly name: string;
}

/** The commands planned for one document. */
export interface FormFieldSyncAssignment {
  /** Index of the document in the input list. */
  readonly documentIndex: number;
  readonly commands: readonly FormFieldSyncCommand[];
}

export interface FormFieldSyncPlan {
  readonly assignments: readonly FormFieldSyncAssignment[];
  /** Names of the form fields the plan creates, in creation order. */
  readonly createdNames: readonly string[];
}

/**
 * _create_or_update_form_fields_on_pdf_records (`:225-250`): for each
 * document, each unique parsed field name is linked to the existing
 * sale.pdf.form.field of that name, or creates one when none exists; a name
 * created for an earlier document is linked afterwards. The document type is
 * the caller's, so commands carry only the name.
 */
export function planFormFieldSync(
  existingNames: readonly string[],
  parsedNamesByDocument: readonly (readonly string[])[],
): FormFieldSyncPlan {
  const known = [...existingNames];
  const createdNames: string[] = [];
  const assignments = parsedNamesByDocument.map((parsedNames, documentIndex) => {
    const commands: FormFieldSyncCommand[] = [];
    for (const name of parsedNames) {
      if (commands.some((command) => command.name === name)) continue;
      if (known.includes(name)) {
        commands.push({ command: 'link', name });
      } else {
        known.push(name);
        createdNames.push(name);
        commands.push({ command: 'create', name });
      }
    }
    return { documentIndex, commands };
  });
  return { assignments, createdNames };
}
