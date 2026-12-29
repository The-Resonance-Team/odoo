import { utmReference } from './mailing-mailing';

export interface MailingActionPlan {
  readonly context: Readonly<Record<string, unknown>>;
  readonly domain: readonly unknown[];
  readonly help: string;
  readonly name: string;
  readonly res_model: string;
  readonly type: 'ir.actions.act_window';
  readonly view_mode: string;
}

const QUOTATIONS_HELPER_HEADER = 'No Quotations yet!';
const QUOTATIONS_HELPER_MESSAGE =
  'Quotations will appear here once your customers add products to their Carts or when your sales reps assign this mailing.';
const INVOICED_HELPER_HEADER = 'No Revenues yet!';
const INVOICED_HELPER_MESSAGE = 'Revenues will appear here once orders are turned into invoices.';

/** `action_redirect_to_quotations` (mailing_mailing.py:48-66). */
export function planQuotationsAction(keys: readonly string[]): MailingActionPlan {
  return {
    context: {
      create: false,
      search_default_filter_not_cancelled: true,
      search_default_group_by_date_day: true,
      sale_report_view_hide_date: true,
    },
    domain: [['utm_reference', 'in', [...keys]]],
    help: `<p class="o_view_nocontent_smiling_face">${QUOTATIONS_HELPER_HEADER}</p><p>${QUOTATIONS_HELPER_MESSAGE}</p>`,
    name: 'Sales Analysis',
    res_model: 'sale.report',
    type: 'ir.actions.act_window',
    view_mode: 'list,pivot,graph,form',
  };
}

export function actionRedirectToQuotations(keys: readonly string[]): MailingActionPlan {
  return planQuotationsAction(keys);
}

export function buildQuotationsAction(keys: readonly string[]): MailingActionPlan {
  return planQuotationsAction(keys);
}

export function redirectToQuotations(keys: readonly string[]): MailingActionPlan {
  return planQuotationsAction(keys);
}

/** `action_redirect_to_invoiced` (mailing_mailing.py:68-85). */
export function planInvoicedAction(input: {
  readonly mailingKeys: readonly string[];
  readonly moveIds: readonly (number | bigint)[];
}): MailingActionPlan {
  return {
    context: {
      create: false,
      edit: false,
      view_no_maturity: true,
      search_default_group_by_invoice_date_week: true,
      invoice_report_view_hide_invoice_date: true,
    },
    domain: [['move_id', 'in', [...input.moveIds]]],
    help: `<p class="o_view_nocontent_smiling_face">${INVOICED_HELPER_HEADER}</p><p>${INVOICED_HELPER_MESSAGE}</p>`,
    name: 'Invoices Analysis',
    res_model: 'account.invoice.report',
    type: 'ir.actions.act_window',
    view_mode: 'list,pivot,graph,form',
  };
}

export function actionRedirectToInvoiced(input: {
  readonly mailingKeys: readonly string[];
  readonly moveIds: readonly (number | bigint)[];
}): MailingActionPlan {
  return planInvoicedAction(input);
}

export function buildInvoicedAction(input: {
  readonly mailingKeys: readonly string[];
  readonly moveIds: readonly (number | bigint)[];
}): MailingActionPlan {
  return planInvoicedAction(input);
}

export function redirectToInvoiced(input: {
  readonly mailingKeys: readonly string[];
  readonly moveIds: readonly (number | bigint)[];
}): MailingActionPlan {
  return planInvoicedAction(input);
}

/** Build mailing keys from mailing objects. */
export function mailingKeys(
  mailings: readonly { readonly model: string; readonly id: number | bigint }[],
): string[] {
  return mailings.map((mailing) => utmReference(mailing.model, mailing.id));
}
