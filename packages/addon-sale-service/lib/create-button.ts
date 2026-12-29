// sale_service SoLineCreateButton
// (odoo-old/addons/sale_service/static/src/components/so_line_create_button/
// so_line_create_button.js:22-43).
//
// The OWL component, the dialog service, the FormViewDialog and the RPC stay
// with the caller; the dialog context decision and the saved-record link are
// pure.

import type { RecordId } from './service-line';

export const SALES_ORDER_DIALOG_TITLE = 'Create Sales Order';

export const SALES_ORDER_DIALOG_MODEL = 'sale.order';

export interface SalesOrderDialogInput {
  /** The many2one field's context. */
  readonly context: Readonly<Record<string, unknown>>;
  /** user.activeCompany.id, the fallback company. */
  readonly activeCompanyId: RecordId;
  /** user.userId. */
  readonly userId: RecordId;
}

export interface SalesOrderDialogPlan {
  readonly title: typeof SALES_ORDER_DIALOG_TITLE;
  readonly resModel: typeof SALES_ORDER_DIALOG_MODEL;
  readonly context: Readonly<Record<string, unknown>>;
}

/**
 * openSalesOrderDialog context (:27-33): the field context, the sale order form
 * view, the company (the context's own, or the active company when it is
 * falsy), the user and no PDF quote builder.
 */
export function planSalesOrderDialog(input: SalesOrderDialogInput): SalesOrderDialogPlan {
  const { context } = input;
  return {
    title: SALES_ORDER_DIALOG_TITLE,
    resModel: SALES_ORDER_DIALOG_MODEL,
    context: {
      ...context,
      form_view_ref: context.so_form_view_ref,
      default_company_id: context.default_company_id || input.activeCompanyId,
      default_user_id: input.userId,
      hide_pdf_quote_builder: true,
    },
  };
}

export interface ServiceLineLink {
  readonly sale_line_id: { readonly id: RecordId | null };
}

/**
 * onRecordSaved (:34-41): the first service line of the created order becomes
 * the line's sale_line_id. Odoo's JS leaves the id undefined for an empty list;
 * the rewrite normalizes it to null.
 */
export function planServiceLineLink(serviceLineIds: readonly RecordId[]): ServiceLineLink {
  return { sale_line_id: { id: serviceLineIds[0] ?? null } };
}
