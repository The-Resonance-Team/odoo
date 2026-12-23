// The FBR answer and what it records on the order.
// Source: odoo-old/addons/l10n_pk_edi_pos/models/pos_order.py:103-114 and
// 339-358 at Odoo 20 commit 67611077d3ee.

import { pkPayloadJson } from './json';
import { pkOrderUsin } from './order';
import { pkGeneratePayload } from './payload';
import { pyUrlencode } from './py';
import type { PkFbrState, PkOrderIdentity, PkPosOrder } from './types';

/** The fields of the FBR JSON answer the code reads. */
export interface PkFbrResponse {
  /** An int or a string, the FBR returns either. */
  readonly Code?: string | number | null;
  readonly Errors?: unknown;
  readonly Response?: string | null;
  readonly InvoiceNumber?: string | null;
  readonly error?: string | { readonly code?: string; readonly message?: string | null } | null;
}

/** Python truthiness of a JSON value, stringified the way a Text field write would. */
function messageOf(value: unknown): string | null {
  if (value === null || value === undefined || value === false || value === '' || value === 0) {
    return null;
  }
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.length ? value.map(String).join(', ') : null;
  if (typeof value === 'object') {
    const keys = Object.keys(value);
    return keys.length ? JSON.stringify(value) : null;
  }
  return String(value);
}

/**
 * `_l10n_pk_edi_pos_parse_response` (models/pos_order.py:103-114): null when
 * the FBR accepted the invoice, else a human-readable error. Code may be an int
 * or a string, so it is compared as `str(Code) != '100'`.
 */
export function pkParseResponse(response: PkFbrResponse): string | null {
  const error = response.error;
  if (error) {
    const message = typeof error === 'object' ? (error.message ?? null) : error;
    return message || 'Unexpected error while contacting the FBR.';
  }
  if (String(response.Code) !== '100' || messageOf(response.Errors)) {
    return (
      messageOf(response.Errors) ?? messageOf(response.Response) ?? 'FBR rejected the invoice.'
    );
  }
  if (!response.InvoiceNumber) {
    return 'FBR did not return an invoice number.';
  }
  return null;
}

/** A response `pkParseResponse` accepted. */
export interface PkFbrAcceptedResponse extends PkFbrResponse {
  readonly InvoiceNumber: string;
}

/** `_l10n_pk_edi_pos_mark_successful` values (models/pos_order.py:339-348). */
export interface PkSuccessValues {
  readonly state: Extract<PkFbrState, 'successful' | 'successful_demo'>;
  readonly invoiceNumber: string;
  readonly qr: string;
  readonly error: false;
}

/**
 * `_l10n_pk_edi_pos_mark_successful` (models/pos_order.py:339-348): the
 * invoice number becomes both the FBR invoice number and the QR content, and
 * the error is cleared. The sandbox records 'successful_demo'.
 */
export function pkSuccessValues(
  response: PkFbrAcceptedResponse,
  mode: 'test' | 'prod',
): PkSuccessValues {
  return {
    state: mode === 'prod' ? 'successful' : 'successful_demo',
    invoiceNumber: response.InvoiceNumber,
    qr: response.InvoiceNumber,
    error: false,
  };
}

/**
 * The chatter post of `_l10n_pk_edi_pos_mark_successful` (:349-352): the body
 * and the JSON attachment name.
 */
export function pkSuccessMessage(
  invoiceNumber: string,
  order: PkOrderIdentity,
): { body: string; attachmentName: string } {
  return {
    body: `The FBR accepted this order under invoice number ${invoiceNumber}.`,
    attachmentName: `FBR Request ${pkOrderUsin(order)}.json`,
  };
}

/** `_l10n_pk_edi_pos_mark_failed` values (models/pos_order.py:353-358). */
export interface PkFailureValues {
  readonly state: Extract<PkFbrState, 'unsuccessful'>;
  readonly error: string;
  readonly toInvoice: false;
}

/** `_l10n_pk_edi_pos_mark_failed` (models/pos_order.py:353-358): no invoice until it succeeds. */
export function pkFailureValues(errorMessage: string): PkFailureValues {
  return { state: 'unsuccessful', error: errorMessage, toInvoice: false };
}

/** The unexpected-exception branch of `_send` (models/pos_order.py:332-335). */
export function pkUnexpectedError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return `The FBR submission failed unexpectedly: ${message}`;
}

export type PkSubmissionOutcome =
  | {
      readonly outcome: 'success';
      readonly values: PkSuccessValues;
      readonly message: string;
      readonly attachmentName: string;
    }
  | { readonly outcome: 'failure'; readonly values: PkFailureValues };

/**
 * The answer handling of `_send` (models/pos_order.py:328-337): a parse error
 * marks the order failed, an accepted answer records it as successful.
 */
export function pkSubmissionOutcome(
  response: PkFbrResponse,
  mode: 'test' | 'prod',
  order: PkOrderIdentity,
): PkSubmissionOutcome {
  const error = pkParseResponse(response);
  if (error) return { outcome: 'failure', values: pkFailureValues(error) };
  const invoiceNumber = response.InvoiceNumber!;
  const { body, attachmentName } = pkSuccessMessage(invoiceNumber, order);
  return {
    outcome: 'success',
    values: pkSuccessValues({ ...response, InvoiceNumber: invoiceNumber }, mode),
    message: body,
    attachmentName,
  };
}

/**
 * `_compute_l10n_pk_edi_pos_payload` (models/pos_order.py:59-65): the payload
 * is downloadable only for a Pakistani order whose submission failed, as the
 * indented JSON of `pkPayloadJson` (Odoo stores it as a BinaryBytes).
 */
export function pkDownloadablePayload(
  order: PkPosOrder,
  sandboxToken: string | null = null,
): string | null {
  if (order.countryCode !== 'PK' || !order.error) return null;
  return pkPayloadJson(pkGeneratePayload(order, sandboxToken));
}

/** An `ir.actions.act_url` the POS order form returns. */
export interface PkUrlAction {
  readonly type: 'ir.actions.act_url';
  readonly url: string;
  readonly target: 'new';
}

/**
 * `download_l10n_pk_edi_pos_payload` (models/pos_order.py:67-76): the
 * web-content URL of the payload binary, named after the order USIN and
 * urlencoded in Odoo's parameter order.
 */
export function pkPayloadDownloadAction(order: PkPosOrder): PkUrlAction {
  const params = pyUrlencode([
    ['model', 'pos.order'],
    ['id', order.id],
    ['field', 'l10n_pk_edi_pos_payload'],
    ['filename', `FBR Request ${pkOrderUsin(order)}.json`],
    ['mimetype', 'application/json'],
    ['download', 'true'],
  ]);
  return { type: 'ir.actions.act_url', url: `/web/content/?${params}`, target: 'new' };
}
