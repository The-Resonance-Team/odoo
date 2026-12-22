// Pure document-fetch decisions of Odoo 20's l10n_ro_edi.
// Source: odoo-old/addons/l10n_ro_edi/models/account_move.py
//   _l10n_ro_edi_fetch_invoice_sent_documents :160-242
//   _l10n_ro_edi_fetch_invoices               :244-294 (held refusal)
//   HOLDING_DAYS                             :17
//
// The SPV requests, the chatter, the ORM writes and the binary payloads are
// the caller's. Fetch/download responses are already-parsed plain values.

import { HOLDING_DAYS } from './constants';

export interface DownloadSignature {
  readonly attachmentRaw?: string;
  readonly keySignature?: string;
  readonly keyCertificate?: string;
}

export interface DownloadInvoice {
  readonly name?: string;
  readonly error?: string;
  readonly amountTotal?: string;
  readonly sellerVat?: string;
  readonly date?: string;
  readonly attachmentRaw?: string;
}

export interface DownloadAnswer {
  readonly signature?: DownloadSignature;
  readonly invoice?: DownloadInvoice;
  readonly error?: string;
}

export type FetchStatusResult =
  | Record<string, never>
  | { readonly error: string }
  | { readonly keyDownload: string; readonly stateStatus: 'ok' | 'nok' };

export interface RefusedOrValidatedDocument {
  readonly state: 'invoice_refused' | 'invoice_validated';
  readonly keyDownload: string;
  readonly keySignature?: string;
  readonly keyCertificate?: string;
  readonly attachmentRaw?: string;
  readonly message?: string;
}

export type FetchSentDocumentPlan =
  | { readonly kind: 'waiting'; readonly message: string }
  | { readonly kind: 'fetch-error'; readonly error: string }
  | { readonly kind: 'download-error'; readonly error: string }
  | {
      readonly kind: 'refused';
      readonly errorMessage: string;
      readonly document: RefusedOrValidatedDocument;
      readonly deleteDocumentStates: readonly ['invoice_sent'];
    }
  | {
      readonly kind: 'validated';
      readonly document: RefusedOrValidatedDocument;
      readonly deleteAllDocuments: true;
    };

export interface FetchSentDocumentInput {
  readonly fetch: FetchStatusResult;
  readonly download?: DownloadAnswer;
}

/**
 * _l10n_ro_edi_fetch_invoice_sent_documents (account_move.py:180-242): no SPV
 * answer means nothing happens yet, an error is reported, a 'nok' answer
 * refuses the invoice and deletes its sent documents, an 'ok' answer
 * validates it and deletes every previous document.
 *
 * Odoo reads result['error'] in the download-error branch, where the error
 * actually lives in the download answer; the port reports the download error.
 */
export function planFetchSentDocument(input: FetchSentDocumentInput): FetchSentDocumentPlan {
  const { fetch, download } = input;
  if (Object.keys(fetch).length === 0) {
    return {
      kind: 'waiting',
      message: 'SPV has not finished processing the invoice, try again later.',
    };
  }
  if ('error' in fetch) {
    return { kind: 'fetch-error', error: fetch.error };
  }
  if (!download || download.error) {
    return { kind: 'download-error', error: download?.error ?? '' };
  }
  const document = {
    keyDownload: fetch.keyDownload,
    keySignature: download.signature?.keySignature,
    keyCertificate: download.signature?.keyCertificate,
    attachmentRaw: download.signature?.attachmentRaw,
  };
  if (fetch.stateStatus === 'nok') {
    const errorMessage = (download.invoice?.error ?? '').replaceAll('\t', '');
    return {
      kind: 'refused',
      errorMessage,
      document: { ...document, state: 'invoice_refused', message: errorMessage },
      deleteDocumentStates: ['invoice_sent'],
    };
  }
  return {
    kind: 'validated',
    document: { ...document, state: 'invoice_validated' },
    deleteAllDocuments: true,
  };
}

/** Message posted for a non-indexed move older than HOLDING_DAYS (account_move.py:268-274). */
export const HELD_REFUSAL_MESSAGE =
  'The invoice has probably been refused by the SPV. We were unable to recover the reason of the refusal because the invoice had not received its index. Duplicate the invoice and attempt to send it again.';

export interface HeldInvoiceInput {
  /** create_date of the invoice's sent document. */
  readonly sentDocumentCreateDate: Date;
  readonly now: Date;
  readonly holdingDays?: number;
}

/**
 * Held-refusal check (account_move.py:262-275): a sent document without index
 * is refused once more than HOLDING_DAYS whole days have passed.
 */
export function shouldRefuseHeldInvoice(input: HeldInvoiceInput): boolean {
  const elapsedMs = input.now.getTime() - input.sentDocumentCreateDate.getTime();
  const elapsedDays = Math.floor(elapsedMs / (24 * 60 * 60 * 1000));
  return elapsedDays > (input.holdingDays ?? HOLDING_DAYS);
}
