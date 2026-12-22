// Pure port of the e-invoice actions, payload names and guards.
// Sources: odoo-old/addons/l10n_in_edi/models/account_move.py:81-141,
// 231-243, 359-437, 789-848; models/account_journal.py:8-34;
// models/ir_attachment.py:9-23; models/res_config_settings.py:25-51;
// wizard/l10n_in_edi_cancel.py:20-26 and
// odoo-old/addons/l10n_in/models/account_invoice.py:14-19
// (Odoo 20 @ 67611077d3ee).
import { documentDateString } from './dates';
import { getDocumentType } from './document';
import type { EdiAttachment } from './types';

/** `EDI_CANCEL_REASON` (l10n_in account_invoice.py:14-19). */
export const CANCEL_REASON_LABELS: Readonly<Record<string, string>> = Object.freeze({
  '1': 'Duplicate',
  '2': 'Data Entry Mistake',
  '3': 'Order Cancelled',
  '4': 'Others',
});

/** `action_export_l10n_in_edi_content_json` (account_move.py:112-117). */
export function exportContentAction(moveId: number): {
  type: 'ir.actions.act_url';
  url: string;
} {
  return {
    type: 'ir.actions.act_url',
    url: `/web/content/account.move/${moveId}/l10n_in_edi_content`,
  };
}

/** The context that opens the cancel wizard (account_move.py:126-128). */
export function cancelWizardContext(moveId: number): { default_move_id: number } {
  return { default_move_id: moveId };
}

/**
 * `action_l10n_in_einvoice_open_pending` (account_journal.py:14-34): the
 * window action listing the journal's invoices still to send.
 */
export function pendingInvoicesAction(input: {
  readonly journalId: number;
  readonly listViewId: number;
  readonly formViewId: number;
}): Record<string, unknown> {
  return {
    type: 'ir.actions.act_window',
    name: 'Invoices to send for E-Invoicing',
    res_model: 'account.move',
    view_mode: 'list,form',
    views: [
      [input.listViewId, 'list'],
      [input.formViewId, 'form'],
    ],
    domain: [
      ['journal_id', '=', input.journalId],
      ['l10n_in_edi_status', '=', 'to_send'],
    ],
    context: { create: false },
  };
}

/**
 * `_get_journal_dashboard_data_batched` filter (account_journal.py:8-12): the
 * to-send count applies to sale journals of companies with the feature.
 */
export function journalDashboardApplies(input: {
  readonly companyFeature: boolean;
  readonly journalType: string;
}): boolean {
  return input.companyFeature && input.journalType === 'sale';
}

/** The four JSON attachment names of the send/cancel flows. */
export type EdiAttachmentKind = 'einvoice' | 'request' | 'cancelEinvoice' | 'cancelRequest';

const ATTACHMENT_SUFFIXES: Readonly<Record<EdiAttachmentKind, string>> = {
  einvoice: '_einvoice.json',
  request: '_request.json',
  cancelEinvoice: '_cancel_einvoice.json',
  cancelRequest: '_cancel_request.json',
};

/**
 * The attachment names built from the move name (account_move.py:303-305,
 * 336-338, 397-399, 411-413): every '/' becomes '_'.
 */
export function ediAttachmentName(invoiceName: string, kind: EdiAttachmentKind): string {
  return `${invoiceName.replace(/\//g, '_')}${ATTACHMENT_SUFFIXES[kind]}`;
}

/**
 * `_unlink_except_l10n_in_government_document` (ir_attachment.py:9-23):
 * attachments holding a government-issued e-invoice JSON may not be deleted.
 * Returns Odoo's UserError message, or null when every attachment may go.
 */
export function unlinkAttachmentBlocked(attachments: readonly EdiAttachment[]): string | null {
  const blocked = attachments.some(
    (attachment) =>
      attachment.resModel === 'account.move' &&
      attachment.mimetype === 'application/json' &&
      attachment.resField === 'l10n_in_edi_attachment_file',
  );
  return blocked ? "You can't unlink an attachment that you received from the government" : null;
}

export interface GspDeprecationWarning {
  readonly message: string;
  readonly actionText: string;
  readonly action: {
    readonly name: string;
    readonly type: 'ir.actions.act_url';
    readonly url: string;
  };
}

/**
 * `_compute_l10n_in_warning` (account_move.py:81-110): the GSP deprecation
 * notice is added for every Indian non-entry invoice in to_send/sent without
 * an error, only while the provider is the default 'tera'; non-admin users get
 * the extra line.
 */
export function gspDeprecationWarning(input: {
  readonly gspProvider?: string;
  readonly isAdmin: boolean;
}): GspDeprecationWarning | null {
  if ((input.gspProvider ?? 'tera') !== 'tera') return null;
  const message =
    '⚠️ Important Notice – GSP Deprecation \n' +
    'The currently selected GSP (Tera Soft) will be deprecated soon.\n' +
    'To ensure uninterrupted e-Invoice and E-way operations, please switch to BVM GSP as per the' +
    (input.isAdmin ? '' : '\n\nYou must contact your system administrator to update the GSP.');
  const url =
    'https://www.odoo.com/documentation/saas-19.1/applications/finance/fiscal_localizations/india.html#gsp-configuration';
  return {
    message,
    actionText: 'Documentation',
    action: { name: 'Documentation', type: 'ir.actions.act_url', url },
  };
}

/** The cancel request payload (account_move.py:368-372). */
export function cancelPayload(input: {
  readonly irn: string | null | undefined;
  readonly reason: string | null;
  readonly remarks: string | null;
}): { Irn: string | null; CnlRsn: string | null; CnlRem: string | null } {
  return {
    Irn: input.irn ?? null,
    CnlRsn: input.reason,
    CnlRem: input.remarks,
  };
}

/**
 * The default request parameters (account_move.py:793-814): auth token,
 * username and GSTIN, merged into extra params when given, otherwise with
 * the JSON payload.
 */
export function connectParams(input: {
  readonly token: string;
  readonly username: string | null;
  readonly gstin: string | null;
  readonly jsonPayload?: unknown;
  readonly params?: Readonly<Record<string, unknown>>;
}): Record<string, unknown> {
  const defaults = { auth_token: input.token, username: input.username, gstin: input.gstin };
  if (input.params) return { ...input.params, ...defaults };
  return { ...defaults, json_payload: input.jsonPayload };
}

/**
 * The `getirnbydocdetails` parameters (account_move.py:249-258): the document
 * type, number and formatted date.
 */
export function getIrnDocDetailsParams(input: {
  readonly moveType: string;
  readonly debitOriginId: number | null;
  readonly name: string | null;
  readonly invoiceDate: Date | string | null;
}): { doc_type: string; doc_num: string | null; doc_date: string | null } {
  return {
    doc_type: getDocumentType(input),
    doc_num: input.name,
    doc_date: documentDateString(input.invoiceDate),
  };
}

/**
 * The invalid-token retry decision (account_move.py:838-847): code 1005 means
 * the credentials were used elsewhere, so Odoo authenticates again and
 * repeats the request once.
 */
export function shouldRetryWithNewToken(response: {
  readonly error?: readonly { readonly code: string | null }[];
}): boolean {
  return (response.error ?? []).some((error) => error.code === '1005');
}
