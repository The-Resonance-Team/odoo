// Pure ports of the Odoo 20 account_peppol EDI proxy user message handling.
// Source: odoo-old/addons/account_peppol/models/account_edi_proxy_user.py
//   _get_peppol_proxy_types     :39-40
//   _get_peppol_proxy_endpoint  :50-56
//   _get_can_send_domain       :173-174
//   _peppol_get_duplicate_message_uuids :422-430
//   _peppol_get_filetype      :507-508
//   _peppol_process_new_messages :515-545
//   _peppol_get_documents_for_status :586-609
//   _peppol_process_error_status :611-633
//   _peppol_process_messages_status :635-652
//   _peppol_get_message_status_error_body :654-656
//   _peppol_get_message_status_update_body :658-660
//   _peppol_process_participant_status :662-678
// The HTTP calls, the ORM searches/writes and the XML parsing are the
// caller's; the functions take plain message objects.

import { getPeppolErrorMessage, type PeppolErrorVals } from './peppol-errors';
import { PEPPOL_PROXY_TYPES } from './selections';

/** _get_peppol_proxy_types (account_edi_proxy_user.py:39-40). */
export function getPeppolProxyTypes(): string[] {
  return [...PEPPOL_PROXY_TYPES];
}

/** _get_peppol_proxy_endpoint (account_edi_proxy_user.py:50-56). */
export function getPeppolProxyEndpoint(endpoint: string, proxyType: string = 'peppol'): string {
  return `/api/${proxyType}/${endpoint.replace(/^\/+/, '')}`;
}

/** _get_can_send_domain (account_edi_proxy_user.py:173-174), as a list. */
export function getCanSendDomain(): string[] {
  return ['sender', 'smp_registration', 'receiver'];
}

/**
 * _peppol_process_participant_status (account_edi_proxy_user.py:662-678):
 * 'draft' resets the company configuration and archives the user; the other
 * known states are stored; an unknown state only warns.
 */
export function computeParticipantStatusPlan(
  proxyState: string | null | undefined,
):
  | { readonly action: 'reset-and-archive'; readonly localState: 'not_registered' }
  | { readonly action: 'set-state'; readonly localState: string }
  | { readonly action: 'warn'; readonly localState: null } {
  const localState = {
    draft: 'not_registered',
    sender: 'sender',
    smp_registration: 'smp_registration',
    receiver: 'receiver',
    rejected: 'rejected',
  }[proxyState ?? ''];
  if (localState === 'not_registered') {
    return { action: 'reset-and-archive', localState };
  }
  if (localState) {
    return { action: 'set-state', localState };
  }
  return { action: 'warn', localState: null };
}

export type StatusRecordKind = 'move' | 'response';

export interface StatusMessageContent {
  readonly document_type?: string;
  readonly state?: string;
  readonly error?: PeppolErrorVals | null;
}

export interface ErrorStatusPlan {
  /** The IAP is still processing: keep the message unacknowledged. */
  readonly retry: boolean;
  readonly final: boolean;
  readonly state?: 'error' | 'not_serviced';
  readonly logBody?: string;
}

/**
 * _peppol_process_error_status (account_edi_proxy_user.py:611-633): 702 means
 * the request is still processing and is fetched again; a response record with
 * 207 is not serviced and any other error is an error, both final; an invoice
 * becomes an error with the formatted Peppol error.
 */
export function classifyPeppolErrorStatus(
  content: StatusMessageContent,
  recordKind: StatusRecordKind,
): ErrorStatusPlan {
  const error = content.error ?? {};
  if (Number(error.code) === 702) {
    return { retry: true, final: false };
  }
  if (recordKind === 'response') {
    if (Number(error.code) === 207) {
      return { retry: false, final: true, state: 'not_serviced' };
    }
    const detail = error.data?.message || error.message || '';
    return {
      retry: false,
      final: true,
      state: 'error',
      logBody: `Peppol business response error: ${detail}`,
    };
  }
  return {
    retry: false,
    final: true,
    state: 'error',
    logBody: getPeppolErrorMessage(error).message,
  };
}

/** _peppol_get_message_status_update_body (account_edi_proxy_user.py:658-660). */
export function getMessageStatusUpdateBody(state: string): string {
  return `Peppol status update: ${state}`;
}

export interface StatusRecordRef {
  readonly kind: StatusRecordKind;
  readonly id: number;
}

export interface MessageStatusUpdate {
  readonly uuid: string;
  readonly record: StatusRecordRef;
  readonly state?: string;
  readonly logBody?: string;
}

/**
 * _peppol_process_messages_status (account_edi_proxy_user.py:635-652): an
 * error either retries (not acknowledged) or applies the error plan; a
 * business response only updates its state; an invoice updates the move state
 * and logs the status. Returns the updates and the acknowledged uuids.
 */
export function planMessagesStatus(
  messages: Readonly<Record<string, StatusMessageContent>>,
  uuidToRecord: Readonly<Record<string, StatusRecordRef>>,
): { readonly updates: MessageStatusUpdate[]; readonly processedUuids: string[] } {
  const updates: MessageStatusUpdate[] = [];
  const processedUuids: string[] = [];
  for (const [uuid, content] of Object.entries(messages)) {
    const record = uuidToRecord[uuid];
    if (!record) {
      continue;
    }
    if (content.error) {
      const plan = classifyPeppolErrorStatus(content, record.kind);
      if (plan.retry) {
        continue;
      }
      updates.push({ uuid, record, state: plan.state, logBody: plan.logBody });
      processedUuids.push(uuid);
      continue;
    }
    if (content.document_type === 'ApplicationResponse') {
      updates.push({ uuid, record, state: content.state });
    } else {
      updates.push({
        uuid,
        record,
        state: content.state,
        logBody:
          content.state !== undefined ? getMessageStatusUpdateBody(content.state) : undefined,
      });
    }
    processedUuids.push(uuid);
  }
  return { updates, processedUuids };
}

export interface MessageUuidRecord {
  readonly uuid?: string | null;
  readonly id: number;
}

/**
 * _peppol_get_documents_for_status (account_edi_proxy_user.py:586-609): the
 * records still processing, moves first up to batch size, then responses for
 * the remainder; over the batch size the caller drops the last entry and
 * retriggers. Odoo keys a dict by uuid, so a repeated uuid keeps the last
 * record; insertion order is preserved here.
 */
export function getDocumentsForStatusPlan(input: {
  readonly batchSize: number;
  readonly moves: readonly MessageUuidRecord[];
  readonly responses: readonly MessageUuidRecord[];
}): { readonly entries: (readonly [string, StatusRecordRef])[]; readonly overflow: boolean } {
  const uuidToRecord = new Map<string, StatusRecordRef>();
  const moves = input.moves.slice(0, input.batchSize);
  for (const move of moves) {
    if (move.uuid) {
      uuidToRecord.set(move.uuid, { kind: 'move', id: move.id });
    }
  }
  if (uuidToRecord.size === input.batchSize) {
    return { entries: [...uuidToRecord.entries()], overflow: false };
  }
  const remaining = input.batchSize - moves.length;
  for (const response of input.responses.slice(0, Math.max(remaining, 0))) {
    if (response.uuid) {
      uuidToRecord.set(response.uuid, { kind: 'response', id: response.id });
    }
  }
  const entries = [...uuidToRecord.entries()];
  if (entries.length > input.batchSize) {
    entries.pop();
    return { entries, overflow: true };
  }
  return { entries, overflow: false };
}

/** _peppol_get_duplicate_message_uuids (account_edi_proxy_user.py:422-430). */
export function getDuplicateMessageUuids(
  messageUuids: readonly string[],
  existingUuids: readonly string[],
): string[] {
  const existing = new Set(existingUuids);
  return [...new Set(messageUuids)].filter((uuid) => existing.has(uuid));
}

/** The duplicate removal of _peppol_get_new_documents (account_edi_proxy_user.py:470-475). */
export function removeDuplicateMessageUuids(
  messageUuids: readonly string[],
  duplicateUuids: readonly string[],
): string[] {
  const duplicates = new Set(duplicateUuids);
  return [...new Set(messageUuids)].filter((uuid) => !duplicates.has(uuid));
}

/** _peppol_get_filetype (account_edi_proxy_user.py:507-508). */
export function getPeppolFiletype(): {
  readonly extension: 'xml';
  readonly mimetype: 'application/xml';
} {
  return { extension: 'xml', mimetype: 'application/xml' };
}

/** The document-type branch of _peppol_process_new_messages (account_edi_proxy_user.py:528-533). */
export function getDocumentMessageKind(
  documentType: string | null | undefined,
): 'response' | 'invoice' {
  return documentType === 'ApplicationResponse' ? 'response' : 'invoice';
}

/** The attachment name of _peppol_process_new_messages (account_edi_proxy_user.py:535). */
export function getIncomingAttachmentName(
  filename: string | null | undefined,
  extension: string,
): string {
  return `${filename || 'attachment'}.${extension}`;
}
