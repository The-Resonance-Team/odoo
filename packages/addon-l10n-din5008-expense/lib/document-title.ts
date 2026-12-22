// Pure port of the DIN 5008 expense-report document title.
//
// Source: odoo-old/addons/l10n_din5008_expense/report/hr_expense_report.xml:3-11
// (Odoo 20), which inherits hr_expense.report_expense and sets
// din5008_document_title before the page div; the variable is consumed by
// odoo-old/addons/l10n_din5008/report/din5008_report.xml:105-114. View
// inheritance, QWeb rendering and the report records stay in the caller.

/** The model tested by `o._name == 'hr.expense'` (hr_expense_report.xml:6). */
export const EXPENSE_MODEL = 'hr.expense';

/** The title the expense override renders (hr_expense_report.xml:7). */
export const EXPENSE_DOCUMENT_TITLE = 'Expenses Report';

/** The h2 fallback when neither `o` nor `docs` is set (din5008_report.xml:106). */
export const DIN5008_FALLBACK_DOCUMENT_TITLE = 'Invoice';

/**
 * A report record reduced to what the title decisions read. `name` is
 * omitted when the model has no `name` field, which is how `'name' in o`
 * (din5008_report.xml:112) is represented without an ORM.
 */
export interface ReportDocument {
  /** `o._name`. */
  readonly model: string;
  /** `o.name`. */
  readonly name?: string | null;
}

/**
 * `din5008_document_title` as set by the expense addon
 * (hr_expense_report.xml:5-9): "Expenses Report" when `o` is an hr.expense,
 * otherwise the empty span, modelled as null. The whitespace QWeb leaves
 * around the span is not significant markup here.
 */
export function expenseDocumentTitle(document: ReportDocument | null | undefined): string | null {
  return document != null && document.model === EXPENSE_MODEL ? EXPENSE_DOCUMENT_TITLE : null;
}

export interface Din5008TitleInput {
  /** `o` when the title is evaluated: the report's first record, when set. */
  readonly document?: ReportDocument | null;
  /** `docs`: the records of the report. */
  readonly docs?: readonly ReportDocument[];
  /** The rendered `din5008_document_title`, e.g. expenseDocumentTitle(o). */
  readonly title?: string | null;
}

/**
 * The h2 text of the DIN 5008 layout (din5008_report.xml:105-114): "Invoice"
 * when neither `o` nor `docs` is set; otherwise the title override when it
 * rendered something, else `o.name` when the model has a name field, else
 * nothing. `o` falls back to `docs[0]` before the name check (:108).
 */
export function din5008DocumentTitle(input: Din5008TitleInput): string {
  const docs = input.docs ?? [];
  if (!input.document && docs.length === 0) {
    return DIN5008_FALLBACK_DOCUMENT_TITLE;
  }
  if (input.title) {
    return input.title;
  }
  const document = input.document ?? docs[0];
  return document?.name ?? '';
}

/**
 * The expense report h2: the DIN 5008 chain fed with the expense addon's
 * title override for `o` (hr_expense_report.xml:5-9 and
 * din5008_report.xml:105-114).
 */
export function expenseReportTitle(
  document: ReportDocument | null | undefined,
  docs: readonly ReportDocument[] = [],
): string {
  return din5008DocumentTitle({ document, docs, title: expenseDocumentTitle(document) });
}
