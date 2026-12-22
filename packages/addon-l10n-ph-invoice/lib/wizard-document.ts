import { isSaleDocument } from './move';
import type { ApplyOn } from './types';

/**
 * Document-level behavior of the discount-privilege wizard.
 *
 * Source: l10n_ph_invoice/wizard/l10n_ph_discount_privilege_wizard.py:65-160.
 * The ORM computes are replaced by pure decisions; the caller reads and
 * writes the records.
 */

export interface MoveStateInput {
  readonly hasMove: boolean;
  readonly state: string;
  readonly moveType: string;
}

/**
 * `_check_can_modify` (:211-220): only draft customer invoices and credit
 * notes can receive privileges. Odoo raises UserError; the port returns the
 * message for the caller.
 */
export function checkCanModify(move: MoveStateInput): string | null {
  if (move.hasMove && (move.state !== 'draft' || !isSaleDocument(move.moveType))) {
    return 'Discount privileges can only be modified on draft customer invoices and credit notes.';
  }
  return null;
}

export interface ScopeSelectionInput {
  readonly applyOn: ApplyOn;
  readonly categoryIds: readonly number[];
  readonly productIds: readonly number[];
}

/**
 * `_check_scope_inputs` (:222-227): a scoped application needs at least one
 * category or product.
 */
export function checkScopeInputs(input: ScopeSelectionInput): string | null {
  if (input.applyOn === 'product_category' && input.categoryIds.length === 0) {
    return 'Please select at least one product category.';
  }
  if (input.applyOn === 'product' && input.productIds.length === 0) {
    return 'Please select at least one product.';
  }
  return null;
}

export interface DocumentFieldsInput {
  readonly documentFields: readonly string[];
  readonly values: Readonly<Record<string, unknown>>;
  /** `field._description_string()` per field. */
  readonly labels: Readonly<Record<string, string>>;
}

/**
 * `_check_document_fields` (:119-142): exactly one of the wizard's document
 * fields must be set. Returns Odoo's message, or null.
 */
export function checkDocumentFields(input: DocumentFieldsInput): string | null {
  const setFields = input.documentFields.filter((field) => Boolean(input.values[field]));
  const label = (field: string): string => input.labels[field] ?? field;
  if (setFields.length === 0) {
    return `You must set one of the following fields to use this wizard: ${input.documentFields
      .map(label)
      .join(', ')}.`;
  }
  if (setFields.length > 1) {
    return `Only one of ${setFields.map(label).join(', ')} can be set on the same wizard.`;
  }
  return null;
}

/**
 * `_get_document` (:109-117): the first set document field, else the empty
 * value of the first field (Odoo returns an empty recordset).
 */
export function getDocument<T>(
  documentFields: readonly string[],
  values: Readonly<Record<string, T | null | undefined>>,
): T | null | undefined {
  for (const field of documentFields) {
    const document = values[field];
    if (document) return document;
  }
  return values[documentFields[0]!];
}

export interface InvoiceLineForWizard {
  readonly id: number;
  readonly displayType: string;
}

export interface AutopopulateInput {
  readonly hasLineIds: boolean;
  readonly moveId: number | null | false;
  /** `move.invoice_line_ids`, in order. */
  readonly invoiceLines: readonly InvoiceLineForWizard[];
  /** `move.invoice_line_ids._get_discount_lines()` ids. */
  readonly discountLineIds: readonly number[];
}

/**
 * `create` autopopulation (:144-160): when line_ids is not given, every product
 * invoice line except the discount-allocation lines becomes a wizard line.
 * Returns null when Odoo leaves line_ids alone.
 */
export function autopopulateWizardLineIds(input: AutopopulateInput): readonly number[] | null {
  if (input.hasLineIds || !input.moveId) return null;
  const discountIds = new Set(input.discountLineIds);
  return input.invoiceLines
    .filter((line) => !discountIds.has(line.id) && line.displayType === 'product')
    .map((line) => line.id);
}

export interface DocumentCompanyCurrencyInput {
  readonly documentCompanyId: number | null | false;
  readonly documentCurrencyId: number | null | false;
  readonly fallbackCompanyId: number;
  readonly fallbackCurrencyId: number;
}

/** `_compute_l10n_ph_document_company_currency` (:65-69). */
export function documentCompanyCurrency(input: DocumentCompanyCurrencyInput): {
  readonly companyId: number;
  readonly currencyId: number;
} {
  return {
    companyId: input.documentCompanyId || input.fallbackCompanyId,
    currencyId: input.documentCurrencyId || input.fallbackCurrencyId,
  };
}

export interface AvailableFilterLine {
  readonly productId: number | null | false;
  readonly categoryId: number | null | false;
}

/** `_compute_available_filters` (:78-86): distinct products and categories of the document lines. */
export function computeAvailableFilters(lines: readonly AvailableFilterLine[]): {
  readonly productIds: readonly number[];
  readonly categoryIds: readonly number[];
} {
  const productIds: number[] = [];
  const categoryIds: number[] = [];
  for (const line of lines) {
    if (line.productId && !productIds.includes(line.productId)) productIds.push(line.productId);
    if (line.categoryId && !categoryIds.includes(line.categoryId)) {
      categoryIds.push(line.categoryId);
    }
  }
  return { productIds, categoryIds };
}

/** `_compute_has_applied_privileges` (:71-76). */
export function linesHaveAppliedPrivileges(
  lines: readonly { readonly hasAppliedDiscountPrivilege: boolean }[],
): boolean {
  return lines.some((line) => line.hasAppliedDiscountPrivilege);
}
