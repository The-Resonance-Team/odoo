// Send and fetch outcomes of Odoo 20's l10n_ro_edi_stock.
// Source: odoo-old/addons/l10n_ro_edi_stock/models/stock_picking.py
//   _l10n_ro_edi_stock_send_etransport_document :682-772
//   _l10n_ro_edi_stock_fetch_document_status    :774-828
// and stock_picking_batch.py :285-378 (send) and :380-435 (fetch).
//
// These are the branches and plain document values; the record creation,
// unlinking, attachment creation and chatter post are the caller's. The
// picking and batch flows differ in which failed documents they delete and in
// the raw XML they keep on an amended success, and both are preserved.

import {
  planSentDocument,
  planSendingFailedDocument,
  planValidatedDocument,
  type StockDocumentCreateValues,
} from './documents';

export type SendVariant = 'picking' | 'batch';
export type SendType = 'send' | 'amend';

export interface ValidatedDocumentSnapshot {
  readonly loadId?: string | false | null;
  readonly uit?: string | false | null;
  readonly rawXml?: string | false | null;
}

export interface UploadContent {
  readonly UIT?: string;
  readonly index_incarcare?: string | number;
}

export interface SendPlanInput {
  readonly variant: SendVariant;
  readonly sendType: SendType;
  readonly name: string;
  readonly validationErrors: readonly string[];
  readonly apiResult?: { readonly error: string } | { readonly content: UploadContent };
  readonly lastValidatedDocument?: ValidatedDocumentSnapshot | null;
  readonly rawXml?: string;
}

export interface SendPlan {
  readonly kind: 'validation-failed' | 'api-failed' | 'sent';
  readonly deleteStates: readonly string[];
  readonly document: StockDocumentCreateValues;
  readonly attachmentName?: string;
  readonly logMessage?: string;
}

function requireKey<T>(value: T | undefined | null, key: string): T {
  if (value === undefined || value === null) {
    throw new Error(`KeyError: '${key}'`);
  }
  return value;
}

function requireLastIds(last: ValidatedDocumentSnapshot | null): {
  loadId: string;
  uit: string;
} {
  if (!last) {
    throw new Error('No validated document to amend.');
  }
  return {
    loadId: requireKey(last.loadId, 'l10n_ro_edi_stock_load_id') as string,
    uit: requireKey(last.uit, 'l10n_ro_edi_stock_uit') as string,
  };
}

function requireLastDocument(last: ValidatedDocumentSnapshot | null): {
  loadId: string;
  uit: string;
  rawXml: string;
} {
  const ids = requireLastIds(last);
  return { ...ids, rawXml: requireKey(last?.rawXml, 'attachment') as string };
}

/** Context value of action_l10n_ro_edi_stock_send_etransport (stock_picking.py:602-606). */
export function getSendType(contextValue?: string | null): SendType {
  return (contextValue ?? 'send') as SendType;
}

/**
 * _l10n_ro_edi_stock_send_etransport_document (stock_picking.py:682-772,
 * batch.py:285-378): the document to create and the documents to delete after
 * a validation failure, an ANAF error or a successful upload.
 *
 * On a validation failure or ANAF error an amend reuses the last validated
 * document's ids, and (on validation failure) its XML. On success the batch
 * keeps the validated XML for an amend while the picking keeps the new one.
 */
export function planSendOutcome(input: SendPlanInput): SendPlan {
  const last = input.lastValidatedDocument ?? null;

  if (input.validationErrors.length > 0) {
    const amendValues =
      input.sendType === 'amend'
        ? (() => {
            const fallback = requireLastDocument(last);
            return {
              loadId: fallback.loadId,
              uit: fallback.uit,
              rawXml: fallback.rawXml,
            };
          })()
        : {};
    return {
      kind: 'validation-failed',
      deleteStates: input.variant === 'batch' ? ['stock_sending_failed'] : [],
      document: planSendingFailedDocument({
        message: input.validationErrors.join('\n'),
        ...amendValues,
      }),
    };
  }

  if (!input.apiResult) {
    throw new Error('An ANAF result is required once validation passed.');
  }

  if ('error' in input.apiResult) {
    const amendIds =
      input.sendType === 'amend'
        ? (() => {
            const ids = requireLastIds(last);
            return { loadId: ids.loadId, uit: ids.uit };
          })()
        : {};
    return {
      kind: 'api-failed',
      deleteStates: input.variant === 'batch' ? ['stock_sending_failed'] : [],
      document: planSendingFailedDocument({
        message: input.apiResult.error,
        rawXml: input.rawXml,
        ...amendIds,
      }),
    };
  }

  const content = input.apiResult.content;
  const loadId = String(requireKey(content.index_incarcare, 'index_incarcare'));
  let uit: string;
  let rawXml = input.rawXml ?? '';

  if (input.sendType === 'send') {
    uit = String(requireKey(content.UIT, 'UIT'));
  } else {
    const fallback = requireLastDocument(last);
    uit = fallback.uit;
    if (input.variant === 'batch') {
      rawXml = fallback.rawXml;
    }
  }

  return {
    kind: 'sent',
    deleteStates: ['stock_sending_failed', 'stock_sent'],
    document: planSentDocument({ loadId, uit, rawXml }),
    attachmentName: `etransport_${input.name.replaceAll('/', '_')}.xml`,
    logMessage: `Generated eTransport XML (UIT: ${uit}) was sent to the authority.`,
  };
}

export interface FetchContent {
  readonly stare: string;
}

export interface FetchPlanInput {
  readonly variant: SendVariant;
  readonly fetchErrors: readonly string[];
  readonly currentDocument: {
    readonly loadId: string;
    readonly uit: string;
    readonly rawXml: string;
  };
  readonly apiResult?: { readonly error: string } | { readonly content: FetchContent };
}

export type FetchPlan =
  | {
      readonly kind: 'failed' | 'validated' | 'still-processing';
      readonly deleteStates: readonly string[];
      readonly document: StockDocumentCreateValues;
    }
  | {
      readonly kind: 'unhandled';
      readonly deleteStates: readonly string[];
      readonly state: string;
      readonly message: string;
    };

/**
 * _l10n_ro_edi_stock_fetch_document_status (stock_picking.py:774-828,
 * batch.py:380-435): the document to create from ANAF's answer and the
 * documents to delete. 'ok' validates, 'in prelucrare' stays sent, a system
 * XML error fails, and any other state is only reported.
 */
export function planFetchOutcome(input: FetchPlanInput): FetchPlan {
  const document = {
    loadId: input.currentDocument.loadId,
    uit: input.currentDocument.uit,
    rawXml: input.currentDocument.rawXml,
  };
  const failedDeleteStates: readonly string[] =
    input.variant === 'batch' ? ['stock_sending_failed'] : [];

  if (input.fetchErrors.length > 0) {
    return {
      kind: 'failed',
      deleteStates: failedDeleteStates,
      document: planSendingFailedDocument({
        message: input.fetchErrors.join('\n'),
        ...document,
      }),
    };
  }

  if (!input.apiResult) {
    throw new Error('An ANAF result is required once fetch validation passed.');
  }

  if ('error' in input.apiResult) {
    return {
      kind: 'failed',
      deleteStates: failedDeleteStates,
      document: planSendingFailedDocument({ message: input.apiResult.error, ...document }),
    };
  }

  const deleteStates = ['stock_sent', 'stock_sending_failed'];
  const state = input.apiResult.content.stare;
  switch (state) {
    case 'ok':
      return { kind: 'validated', deleteStates, document: planValidatedDocument(document) };
    case 'in prelucrare':
      return { kind: 'still-processing', deleteStates, document: planSentDocument(document) };
    case 'XML cu erori nepreluat de sistem':
      return {
        kind: 'failed',
        deleteStates,
        document: planSendingFailedDocument({ message: 'XML contains errors.', ...document }),
      };
    default:
      return {
        kind: 'unhandled',
        deleteStates,
        state,
        message: `Unhandled eTransport document state: ${state}`,
      };
  }
}
