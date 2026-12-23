/**
 * `send_invoice` multipart payload of the e-invoo direct API.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo_bridge/models/account_move.py:82-101`.
 */

/** `send_invoice` request values the parent submission prepares. */
export interface IssueInvoiceRequestValues {
  xml: string;
  invoice_name: string;
  invoice_amount_total: string;
  invoice_datetime: string;
  invoice_id: string;
  invoice_currency?: string | null;
  issue_date?: string | null;
}

/** Multipart form values (account_move.py:83-94). */
export interface IssueInvoiceFormValues {
  send_action: 'post_invoices';
  xml: string;
  invoice_name: string;
  invoice_amount_total: string;
  invoice_datetime: string;
  move_id: string;
  invoice_currency?: string;
  issue_date?: string;
}

/** One multipart file part; `requests` `(None, str(value))` has no filename. */
export interface EInvooMultipartField {
  name: string;
  filename: null;
  value: string;
}

/** The `send_invoice` call: endpoint and multipart parts (account_move.py:96-101). */
export interface IssueInvoiceRequest {
  endpoint: 'send_invoice';
  fields: EInvooMultipartField[];
}

/**
 * Build the `send_invoice` form values.
 *
 * Odoo 20 `account_move.py:83-94` (`_l10n_gr_edi_issue_invoice`): the fixed
 * `post_invoices` action, the submission XML and identifiers, with
 * `invoice_currency` and `issue_date` only when they are truthy. The
 * `move_id` part carries the provider invoice id.
 */
export function issueInvoiceFormValues(values: IssueInvoiceRequestValues): IssueInvoiceFormValues {
  const formValues: IssueInvoiceFormValues = {
    send_action: 'post_invoices',
    xml: values.xml,
    invoice_name: values.invoice_name,
    invoice_amount_total: values.invoice_amount_total,
    invoice_datetime: values.invoice_datetime,
    move_id: values.invoice_id,
  };
  if (values.invoice_currency) {
    formValues.invoice_currency = values.invoice_currency;
  }
  if (values.issue_date) {
    formValues.issue_date = values.issue_date;
  }
  return formValues;
}

/**
 * Build the multipart parts of the `send_invoice` call.
 *
 * Odoo 20 `account_move.py:100`: every form value becomes a file part with no
 * filename and the value converted with `str()`. All bridge values are
 * already strings, so `String` is exact here.
 */
export function issueInvoiceRequest(values: IssueInvoiceRequestValues): IssueInvoiceRequest {
  const formValues = issueInvoiceFormValues(values);
  return {
    endpoint: 'send_invoice',
    fields: Object.entries(formValues).map(([name, value]) => ({
      name,
      filename: null,
      value: String(value),
    })),
  };
}
