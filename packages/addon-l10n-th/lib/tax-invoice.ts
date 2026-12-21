// Pure Thailand tax invoice decisions.
//
// Source: odoo-old/addons/l10n_th/models/account_move.py and
// models/l10n_th_tax_invoice.py (Odoo 20 @ 67611077d3ee). Recordsets, the
// create/write/post hooks and report rendering stay in the caller.

/** The Thai invoice report, returned when the company fiscal country is TH (account_move.py:30-34). */
export const TH_INVOICE_REPORT_XMLID = 'l10n_th.report_invoice_document';

/** The tax invoice report action (l10n_th_tax_invoice.py:110-112). */
export const TH_REPORT_TAX_INVOICE_XMLID = 'l10n_th.action_report_tax_invoice';

/**
 * `_get_name_invoice_report` (account_move.py:30-34): a Thai company prints
 * its own invoice document; every other company keeps the base report.
 */
export function thInvoiceReportName(countryCode: string | null, superName: string): string {
  return countryCode === 'TH' ? TH_INVOICE_REPORT_XMLID : superName;
}

/** The two tax invoice sequence codes (template_th.py:52-68). */
export const TH_TAX_INVOICE_SEQUENCE_CODE = 'l10n_th.tax.invoice.tax_invoice_number';
export const TH_RECEIPT_TAX_INVOICE_SEQUENCE_CODE =
  'l10n_th.tax.invoice.receipt_tax_invoice_number';

/** l10n_th_tax_invoice.py:100-101: a tax invoice tied to a payment is a receipt. */
export function thTaxInvoiceSequenceCode(hasPaymentMove: boolean): string {
  return hasPaymentMove ? TH_RECEIPT_TAX_INVOICE_SEQUENCE_CODE : TH_TAX_INVOICE_SEQUENCE_CODE;
}

export interface ThSequenceCandidate {
  readonly id: unknown;
  /** ir.sequence company_id; null is Odoo's False (the shared sequence). */
  readonly companyId: unknown;
  readonly code: string;
}

export interface ThSequenceSelection {
  readonly sequences: readonly ThSequenceCandidate[];
  readonly sequenceCode: string;
  /**
   * The invoice company's `parent_ids` in Odoo order: root first, the
   * company itself last (res_company.py:191-194 includes self).
   */
  readonly invoiceCompanyParentIds: readonly unknown[];
}

/**
 * l10n_th_tax_invoice.py:98-108: walk the company and its ancestors from the
 * deepest (the company itself) to the root, then the company-less sequence;
 * the first sequence with the wanted code wins. Multiple sequences of a
 * company keep the caller's (read_group) order, so the first one is used.
 * Returns the sequence id, or null when none exists.
 */
export function selectThTaxInvoiceSequence(selection: ThSequenceSelection): unknown {
  const companies: (unknown | null)[] = [
    ...selection.invoiceCompanyParentIds.slice().reverse(),
    null,
  ];
  for (const companyId of companies) {
    const found = selection.sequences.find(
      (sequence) => sequence.code === selection.sequenceCode && sequence.companyId === companyId,
    );
    if (found) {
      return found.id;
    }
  }
  return null;
}

export interface ThTaxInvoiceTitleInput {
  readonly taxInvoiceNumber: string | null;
  readonly state: 'draft' | 'posted' | 'cancel';
  readonly hasPaymentMove: boolean;
}

/**
 * `_get_tax_invoice_document_title` (l10n_th_tax_invoice.py:71-88): the
 * report title. A cancelled document wins; a payment-linked one is a
 * "Receipt / Tax Invoice"; a draft is prefixed last. A False number renders
 * as Python's 'False'.
 */
export function getThTaxInvoiceDocumentTitle(input: ThTaxInvoiceTitleInput): string {
  const number = input.taxInvoiceNumber ?? 'False';
  if (input.state === 'cancel') {
    return `Cancelled ${number}`;
  }
  let docName = input.hasPaymentMove ? `Receipt / Tax Invoice ${number}` : `Tax Invoice ${number}`;
  if (input.state === 'draft') {
    docName = `Draft ${docName}`;
  }
  return docName;
}

/** One leaf of an Odoo domain: `(field, operator, value)`. */
export type ThDomainLeaf = readonly [field: string, operator: string, value: unknown];

/**
 * `_get_th_moves_domain` (account_move.py:75-82): the TH VAT-registered moves.
 * Odoo builds a `Domain` and ANDs the optional domain; a leaf list is the same
 * implicit AND, so concatenation preserves the semantics.
 */
export function getThMovesDomain(
  additionalDomain: readonly ThDomainLeaf[] = [],
): readonly ThDomainLeaf[] {
  return [
    ['country_code', '=', 'TH'],
    ['l10n_th_is_vat_registered', '=', true],
    ...additionalDomain,
  ];
}

export interface ThHierarchyTax {
  readonly id: number;
  /** 'group' expands its children (account_tax.py:4862-4863). */
  readonly amountType?: string;
  readonly children?: readonly ThHierarchyTax[];
  readonly isWithholdingTax?: boolean;
  readonly taxExigibility?: 'on_invoice' | 'on_payment' | null;
}

/**
 * `flatten_taxes_hierarchy` (account_tax.py:4862-4863): a group tax is
 * replaced by its children, recursively, in order; other taxes stay.
 */
export function flattenThTaxesHierarchy(
  taxes: readonly ThHierarchyTax[],
): readonly ThHierarchyTax[] {
  const flat: ThHierarchyTax[] = [];
  const visit = (tax: ThHierarchyTax): void => {
    if (tax.amountType === 'group') {
      for (const child of tax.children ?? []) visit(child);
      return;
    }
    flat.push(tax);
  };
  for (const tax of taxes) visit(tax);
  return flat;
}

export interface ThInvoiceLineExigibilityInput {
  /** `display_type`: only 'product' lines count. */
  readonly displayType: string;
  readonly taxes: readonly ThHierarchyTax[];
}

/**
 * `_get_exigible_invoice_lines` (account_move.py:84-98): a product line
 * with at least one non-withholding tax of the wanted exigibility, after
 * flattening the tax groups.
 */
export function isThExigibleInvoiceLine(
  line: ThInvoiceLineExigibilityInput,
  taxExigibility: 'on_invoice' | 'on_payment',
): boolean {
  if (line.displayType !== 'product') {
    return false;
  }
  return flattenThTaxesHierarchy(line.taxes).some(
    (tax) => !tax.isWithholdingTax && tax.taxExigibility === taxExigibility,
  );
}
