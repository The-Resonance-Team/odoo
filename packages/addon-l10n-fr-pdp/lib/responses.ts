// Pure CDAR response helpers of Odoo 20 l10n_fr_pdp: extracting a response's
// info from a parsed CDAR tree and formatting status/payment info.
// Source: odoo-old/addons/l10n_fr_pdp/models/account_edi_proxy_user.py:679-891
//         odoo-old/addons/l10n_fr_pdp/models/account_move.py:227-254
//
// XML parsing itself is out of scope: the caller supplies the CDAR node values
// (the same strings lxml's findtext returns). Returned markup is the HTML
// fragment Odoo builds with markupsafe.Markup, as a plain string.

import { parseCdarDateTimeNode } from './dates';
import type { CivilDateTime } from './dates';
import { getProcessConditionResponseCode, PAYMENT_TYPE_CODES } from './status-codes';

export interface CdarPaymentInfo {
  readonly typeCode?: string | null;
  readonly amount?: string | null;
  readonly currency?: string | null;
  readonly taxPercent?: string | null;
}

export interface CdarIncludedNote {
  readonly subjectCode?: string | null;
  readonly content?: string | null;
}

export interface CdarStatusNode {
  readonly index?: string | null;
  readonly reasonCode?: string | null;
  readonly reason?: string | null;
  readonly paymentInfos?: readonly CdarPaymentInfo[];
  readonly includedNotes?: readonly CdarIncludedNote[];
}

export interface CdarAcknowledgementInput {
  /** ReferenceReferencedDocument/ProcessConditionCode text. */
  readonly processConditionCode?: string | null;
  /** IssueDateTime/DateTimeString text and its format attribute. */
  readonly issueDateTimeText?: string | null;
  readonly issueDateTimeFormat?: string | null;
  /** ReferenceReferencedDocument/SpecifiedDocumentStatus nodes. */
  readonly statusNodes?: readonly CdarStatusNode[];
}

export interface CdarStatusInfo {
  readonly index: string | null;
  readonly reasonCode: string | null;
  readonly reason: string | null;
  readonly paymentInfos: readonly Required<CdarPaymentInfo>[];
  readonly note: string;
}

export interface CdarResponseInfo {
  readonly processConditionCode: string | null;
  readonly responseCode: string | null;
  readonly issueDate: CivilDateTime | null;
  readonly statusInfos: readonly CdarStatusInfo[];
}

/** _pdp_parse_included_note (account_edi_proxy_user.py:679-684). */
export function parseIncludedNote(
  subjectCode: string | null | undefined,
  content: string | null | undefined,
): string {
  return `${subjectCode ? `(${subjectCode})` : ''}${content ?? ''}`;
}

/**
 * _pdp_extract_response_info (account_edi_proxy_user.py:686-718): the process
 * condition code, its mapped response code, the issue date and the status
 * info of each status node.
 */
export function extractResponseInfo(document: CdarAcknowledgementInput): CdarResponseInfo {
  const statusInfos: CdarStatusInfo[] = (document.statusNodes ?? []).map((node) => ({
    index: node.index ?? null,
    reasonCode: node.reasonCode ?? null,
    reason: node.reason ?? null,
    paymentInfos: (node.paymentInfos ?? []).map((payment) => ({
      typeCode: payment.typeCode ?? null,
      amount: payment.amount ?? null,
      currency: payment.currency ?? null,
      taxPercent: payment.taxPercent ?? null,
    })),
    note: (node.includedNotes ?? [])
      .map((note) => parseIncludedNote(note.subjectCode, note.content))
      .filter((note) => note)
      .join('\n'),
  }));
  const processConditionCode = document.processConditionCode ?? null;
  return {
    processConditionCode,
    responseCode: getProcessConditionResponseCode(processConditionCode) ?? null,
    issueDate: parseCdarDateTimeNode(document.issueDateTimeText, document.issueDateTimeFormat),
    statusInfos,
  };
}

/** Python str.splitlines (no trailing empty line, all Unicode boundaries). */
export function splitLines(value: string): string[] {
  if (!value) {
    return [];
  }
  // eslint-disable-next-line no-control-regex -- Python splitlines includes these separators.
  const lines = value.split(/\r\n|[\n\r\v\f\x1c\x1d\x1e\x85\u2028\u2029]/);
  // Python splitlines does not add an empty line after a trailing break.
  if (lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines;
}

/** _format_multiline_value (account_edi_proxy_user.py:783-786). */
export function formatMultilineValue(value: unknown): string {
  return splitLines(String(value)).join('<br/>');
}

function textOrNone(value: string | null | undefined): string {
  return value ?? 'None';
}

/** _format_payment_info (account_edi_proxy_user.py:720-739). */
export function formatPaymentInfo(info: CdarPaymentInfo, separator = '\n'): string {
  const typeCode = info.typeCode ?? null;
  const typeString = typeCode === null ? undefined : PAYMENT_TYPE_CODES.get(typeCode);
  const amount = info.amount ?? null;
  const currency = info.currency ?? null;
  const taxPercent = info.taxPercent ?? null;

  const infos: string[] = [];
  if (typeCode && typeString) {
    infos.push(`[${typeCode}] ${typeString}`);
  } else if (typeCode) {
    infos.push(`[${typeCode}]`);
  }
  if (amount && taxPercent) {
    infos.push(`${amount} ${textOrNone(currency)} (including ${taxPercent}% VAT)`);
  } else if (amount) {
    infos.push(`${amount} ${textOrNone(currency)}`);
  }
  return infos.join(separator);
}

export interface StatusInfoLike {
  readonly reasonCode?: string | null;
  readonly reason?: string | null;
  readonly note?: string | null;
  readonly paymentInfos?: readonly CdarPaymentInfo[];
}

/** _format_status_info (account_edi_proxy_user.py:741-764). */
export function formatStatusInfo(status: StatusInfoLike, separator = '\n'): string {
  const reasonCode = status.reasonCode ?? null;
  const reason = status.reason ?? null;
  const note = status.note ?? null;

  const infos: string[] = [];
  if (reasonCode && reason) {
    infos.push(`[${reasonCode}] ${reason}`);
  } else if (reasonCode) {
    infos.push(`[${reasonCode}]`);
  } else if (reason) {
    infos.push(reason);
  }
  if (note) {
    infos.push(note);
  }
  const paymentInfos = status.paymentInfos ?? [];
  if (paymentInfos.length) {
    infos.push('Payment Info:');
    for (const paymentInfo of paymentInfos) {
      infos.push(formatPaymentInfo(paymentInfo, separator));
    }
  }
  return infos.join(separator);
}

/** _pdp_status_infos_to_details (account_edi_proxy_user.py:766-772). */
export function statusInfosToDetails(statusInfos: readonly CdarStatusInfo[]): string[] {
  return statusInfos.map((status) => formatStatusInfo(status)).filter((message) => message);
}

/** _pdp_proxy_error_message (account_edi_proxy_user.py:774-777). */
export function proxyErrorMessage(error: {
  readonly data?: { readonly message?: string | null } | null;
  readonly message?: string | null;
  readonly subject?: string | null;
}): string {
  return error.data?.message || error.message || error.subject || 'Unknown error';
}

/** _pdp_selection_label (account_edi_proxy_user.py:778-783). */
export function selectionLabel(
  selection: ReadonlyMap<string, string>,
  value: string | null | undefined,
): string | null | undefined {
  if (!value) {
    return value;
  }
  return selection.get(value) ?? value;
}

/** _pdp_format_einvoicing_message (account_edi_proxy_user.py:822-879). */
export function formatEinvoicingMessage(input: {
  readonly paStatus?: string | null;
  readonly ppfStatus?: string | null;
  readonly details?: readonly string[] | null;
  readonly errors?: readonly string[] | null;
  readonly errorSource?: string | null;
}): string {
  const items: string[] = [];
  if (input.paStatus) {
    items.push(`<li><strong>PA Status:</strong> ${input.paStatus}</li>`);
  }
  if (input.ppfStatus) {
    items.push(`<li><strong>PPF Status:</strong> ${input.ppfStatus}</li>`);
  }
  if (input.details && input.details.length) {
    const detailItems = input.details
      .map((detail) => `<li>${formatMultilineValue(detail)}</li>`)
      .join('');
    items.push(`<li><strong>Details:</strong><ul>${detailItems}</ul></li>`);
  }
  if (input.errors !== null && input.errors !== undefined) {
    const errorItems = input.errors
      .map((error) => `<li>${formatMultilineValue(error)}</li>`)
      .join('');
    const label = input.errorSource ? `${input.errorSource}:` : 'Errors:';
    items.push(`<li><strong>${label}</strong><ul>${errorItems}</ul></li>`);
  }
  if (!items.length) {
    return '';
  }
  return `<strong>E-Invoicing Status Update</strong><ul class="mb-0">${items.join('')}</ul>`;
}

/** _pdp_format_message_body (account_edi_proxy_user.py:880-891). */
export function formatMessageBody(
  flowNumber: string,
  mainMessage: string,
  markupStatusInfo?: string | null,
): string {
  const messages = [`[Flow ${flowNumber}] ${mainMessage}`];
  if (markupStatusInfo) {
    messages.push(`It included the following status info:<br/>${markupStatusInfo}`);
  }
  return messages.join('<br/><br/>');
}
