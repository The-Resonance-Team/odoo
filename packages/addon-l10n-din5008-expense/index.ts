// Public entry point: pure port of Odoo 20 l10n_din5008_expense report
// behavior (the DIN 5008 expense document title and the h2 title chain it
// feeds). Implementation lives in lib/ and is private (packages/README.md).
// ORM loading, views, QWeb reports and translations are not ported.

export type { Din5008TitleInput, ReportDocument } from './lib/document-title';
export {
  DIN5008_FALLBACK_DOCUMENT_TITLE,
  EXPENSE_DOCUMENT_TITLE,
  EXPENSE_MODEL,
  din5008DocumentTitle,
  expenseDocumentTitle,
  expenseReportTitle,
} from './lib/document-title';
