// Pure message-processing decisions of Odoo 20's l10n_ro_edi.
// Source: odoo-old/addons/l10n_ro_edi/models/account_move.py
//   _l10n_ro_edi_process_invoice_accepted_messages :296-377
//   _l10n_ro_edi_process_invoice_refused_messages  :379-431
//
// Messages come from the SPV synchronization with their answers already
// downloaded. The chatter, the ORM writes, the attachments and the bill
// creation are the caller's.

import type { RoEdiDocumentState } from './constants';
import type { SpvMessage } from './bills';

export interface RoEdiDocumentStateRef {
  readonly id: number;
  readonly state: RoEdiDocumentState;
}

export interface RoInvoiceRef {
  readonly id: number;
  readonly name: string;
  readonly index?: string | null;
  readonly state?: string | null;
  readonly documents?: readonly RoEdiDocumentStateRef[];
}

export interface AcceptedDocumentCreate {
  readonly invoiceId: number;
  readonly state: 'invoice_validated';
  readonly keyDownload: string;
  readonly keySignature?: string;
  readonly keyCertificate?: string;
  readonly attachmentRaw?: string;
}

export interface AcceptedMessagesPlan {
  /** Index/state recovered by matching an invoice name. */
  readonly invoiceWrites: {
    readonly invoiceId: number;
    readonly index: string;
    readonly state: 'invoice_sent';
  }[];
  readonly documentIdsToDelete: number[];
  readonly documentsToCreate: AcceptedDocumentCreate[];
  readonly acceptedInvoiceIds: number[];
  readonly downloadErrors: { readonly invoiceId: number; readonly error: string }[];
}

/**
 * _l10n_ro_edi_process_invoice_accepted_messages (account_move.py:296-377):
 * messages match an invoice by SPV index, or by invoice name when the upload
 * never received an index. A name match recovers the index and marks the
 * invoice sent. An errored answer is reported; an accepted one deletes the
 * sent/refused documents and records a validated document.
 */
export function planAcceptedMessages(
  messages: readonly SpvMessage[],
  invoices: readonly RoInvoiceRef[],
): AcceptedMessagesPlan {
  const names = new Set<string>();
  for (const message of messages) {
    if (!message.answer.error && message.answer.invoice?.name) {
      names.add(message.answer.invoice.name);
    }
  }
  const indexes = messages.map((message) => message.idSolicitare);
  const candidates = invoices.filter(
    (invoice) =>
      (invoice.index && indexes.includes(invoice.index) && invoice.state === 'invoice_sent') ||
      (!invoice.index && names.has(invoice.name) && invoice.state === 'invoice_not_indexed'),
  );

  const indexToInvoice = new Map<string, RoInvoiceRef>();
  const nameToInvoice = new Map<string, RoInvoiceRef>();
  for (const invoice of candidates) {
    if (invoice.index) {
      indexToInvoice.set(invoice.index, invoice);
    }
    nameToInvoice.set(invoice.name, invoice);
  }

  const plan: {
    invoiceWrites: AcceptedMessagesPlan['invoiceWrites'][number][];
    documentIdsToDelete: number[];
    documentsToCreate: AcceptedDocumentCreate[];
    acceptedInvoiceIds: number[];
    downloadErrors: { invoiceId: number; error: string }[];
  } = {
    invoiceWrites: [],
    documentIdsToDelete: [],
    documentsToCreate: [],
    acceptedInvoiceIds: [],
    downloadErrors: [],
  };

  for (const message of messages) {
    let invoice = indexToInvoice.get(message.idSolicitare);
    if (!invoice) {
      const name = message.answer.invoice?.name;
      if (message.answer.error || !name) {
        continue;
      }
      invoice = nameToInvoice.get(name);
      if (!invoice) {
        continue;
      }
      plan.invoiceWrites.push({
        invoiceId: invoice.id,
        index: message.idSolicitare,
        state: 'invoice_sent',
      });
    }

    if (message.answer.error) {
      plan.downloadErrors.push({ invoiceId: invoice.id, error: message.answer.error });
      continue;
    }

    for (const document of invoice.documents ?? []) {
      if (document.state === 'invoice_sent' || document.state === 'invoice_refused') {
        plan.documentIdsToDelete.push(document.id);
      }
    }
    plan.acceptedInvoiceIds.push(invoice.id);
    plan.documentsToCreate.push({
      invoiceId: invoice.id,
      state: 'invoice_validated',
      keyDownload: message.id,
      keySignature: message.answer.signature?.keySignature,
      keyCertificate: message.answer.signature?.keyCertificate,
      attachmentRaw: message.answer.signature?.attachmentRaw,
    });
  }

  return plan;
}

export interface RefusedDocumentCreate {
  readonly invoiceId: number;
  readonly state: 'invoice_refused';
  readonly message: string;
  readonly keyDownload: string;
  readonly keySignature?: string;
  readonly keyCertificate?: string;
  readonly attachmentRaw?: string;
}

export interface RefusedMessagesPlan {
  readonly documentIdsToDelete: number[];
  readonly documentsToCreate: RefusedDocumentCreate[];
  readonly refusedInvoiceIds: number[];
  readonly downloadErrors: { readonly invoiceId: number; readonly error: string }[];
}

/**
 * _l10n_ro_edi_process_invoice_refused_messages (account_move.py:379-431):
 * only an invoice with a matching index and a sent state is considered; a
 * refusal deletes its sent documents and records the SPV error message.
 */
export function planRefusedMessages(
  messages: readonly SpvMessage[],
  invoices: readonly RoInvoiceRef[],
): RefusedMessagesPlan {
  const indexes = messages.map((message) => message.idSolicitare);
  const indexToInvoice = new Map<string, RoInvoiceRef>();
  for (const invoice of invoices) {
    if (invoice.index && indexes.includes(invoice.index) && invoice.state === 'invoice_sent') {
      indexToInvoice.set(invoice.index, invoice);
    }
  }

  const plan: {
    documentIdsToDelete: number[];
    documentsToCreate: RefusedDocumentCreate[];
    refusedInvoiceIds: number[];
    downloadErrors: { invoiceId: number; error: string }[];
  } = {
    documentIdsToDelete: [],
    documentsToCreate: [],
    refusedInvoiceIds: [],
    downloadErrors: [],
  };

  for (const message of messages) {
    const invoice = indexToInvoice.get(message.idSolicitare);
    if (!invoice) {
      continue;
    }
    if (message.answer.error) {
      plan.downloadErrors.push({ invoiceId: invoice.id, error: message.answer.error });
      continue;
    }
    for (const document of invoice.documents ?? []) {
      if (document.state === 'invoice_sent') {
        plan.documentIdsToDelete.push(document.id);
      }
    }
    const errorMessage = (message.answer.invoice?.error ?? '').replaceAll('\t', '');
    plan.refusedInvoiceIds.push(invoice.id);
    plan.documentsToCreate.push({
      invoiceId: invoice.id,
      state: 'invoice_refused',
      message: errorMessage,
      keyDownload: message.id,
      keySignature: message.answer.signature?.keySignature,
      keyCertificate: message.answer.signature?.keyCertificate,
      attachmentRaw: message.answer.signature?.attachmentRaw,
    });
  }

  return plan;
}
