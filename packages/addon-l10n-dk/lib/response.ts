// Pure Nemhandel response decisions from
// l10n_dk/models/account_edi_proxy_user.py. No ORM and no XML library: the
// ApplicationResponse reader is a small namespace-agnostic tag scan, and the
// caller performs the writes and message logs.
// Sources:
//   account_edi_proxy_user.py:139-149 _nemhandel_extract_response_info
//   account_edi_proxy_user.py:151-192 _nemhandel_import_response
//   account_edi_proxy_user.py:377-399 _nemhandel_process_error_status
//   account_edi_proxy_user.py:401-417 _nemhandel_process_messages_status

export type NemhandelRecordKind = 'move' | 'response';

export interface ExtractedResponseInfo {
  /** DocumentResponse/Response/ResponseCode text. */
  readonly status: string;
  /** Each Description text with Odoo's 'N/A' fallback for an empty one. */
  readonly noteParts: readonly string[];
  /** Odoo's Markup note: '<br>' joined, HTML-escaped parts, or null when there are none. */
  readonly noteHtml: string | null;
}

function decodeEntities(text: string): string {
  return text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replaceAll(/&#x([0-9a-fA-F]+);/g, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replaceAll('&amp;', '&');
}

/**
 * _nemhandel_extract_response_info (account_edi_proxy_user.py:139-149):
 * ResponseCode and the Description list under DocumentResponse/Response. This
 * scan reads the first ResponseCode and every Description before that
 * Response's closing tag; a document with several Response blocks is not
 * modelled (the OIOUBL ApplicationResponse has one).
 */
export function extractResponseInfo(document: string): ExtractedResponseInfo {
  const codeMatch =
    /<(?:[\w.-]+:)?ResponseCode\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?ResponseCode>/.exec(document);
  // Odoo's lxml find(...).text raises on a missing code; this port throws too.
  if (!codeMatch) throw new Error('ResponseCode not found in the ApplicationResponse');
  const status = decodeEntities(codeMatch[1] as string);
  const closing = /<\/(?:[\w.-]+:)?Response>/.exec(document.slice(codeMatch.index));
  const scope = closing ? document.slice(0, codeMatch.index + closing.index) : document;
  const noteParts: string[] = [];
  for (const match of scope.matchAll(
    /<(?:[\w.-]+:)?Description\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?Description>/g,
  )) {
    const text = decodeEntities(match[1] as string);
    noteParts.push(text || 'N/A');
  }
  return {
    status,
    noteParts,
    // markupsafe escapes a plain str interpolated into Markup.
    noteHtml:
      noteParts.length > 0
        ? noteParts
            .map(
              (part) =>
                `<br>${part.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&#34;').replaceAll("'", '&#39;')}`,
            )
            .join('')
        : null,
  };
}

export type NemhandelImportResponseDecision =
  | { readonly kind: 'no-origin-move' }
  | { readonly kind: 'none' }
  | {
      readonly kind: 'create-response';
      readonly responseCode: 'BusinessAccept' | 'BusinessReject';
      readonly log: 'accepted' | 'rejected' | null;
    }
  | { readonly kind: 'log-issue'; readonly technical: boolean };

/**
 * _nemhandel_import_response (account_edi_proxy_user.py:151-192): a response is
 * stored for BusinessAccept/BusinessReject when its origin move is known; a
 * done response logs the accept/reject, and TechnicalReject/ProfileReject log
 * an issue on the move.
 */
export function nemhandelImportResponseDecision(input: {
  readonly hasOriginMove: boolean;
  readonly status: string | null;
  readonly state: string | null;
}): NemhandelImportResponseDecision {
  if (!input.hasOriginMove) return { kind: 'no-origin-move' };
  if (input.status === 'BusinessAccept' || input.status === 'BusinessReject') {
    const log =
      input.state === 'done' ? (input.status === 'BusinessReject' ? 'rejected' : 'accepted') : null;
    return { kind: 'create-response', responseCode: input.status, log };
  }
  if (input.status === 'TechnicalReject' || input.status === 'ProfileReject') {
    return { kind: 'log-issue', technical: input.status === 'TechnicalReject' };
  }
  return { kind: 'none' };
}

export type NemhandelErrorDecision =
  | { readonly kind: 'retry' }
  | {
      readonly kind: 'response-state';
      readonly state: 'not_serviced' | 'error';
      readonly logError: boolean;
    }
  | { readonly kind: 'move-state'; readonly state: 'error'; readonly logError: true };

/**
 * _nemhandel_process_error_status (account_edi_proxy_user.py:377-399): code
 * 702 is a not-ready answer to fetch again; a response record maps 207 to
 * not_serviced and anything else to error (with a log); a move becomes error.
 */
export function nemhandelProcessErrorStatus(input: {
  readonly errorCode: number | string | null;
  readonly recordKind: NemhandelRecordKind;
}): NemhandelErrorDecision {
  const code = input.errorCode === null ? null : String(input.errorCode);
  if (code === '702') return { kind: 'retry' };
  if (input.recordKind === 'response') {
    if (code === '207') return { kind: 'response-state', state: 'not_serviced', logError: false };
    return { kind: 'response-state', state: 'error', logError: true };
  }
  return { kind: 'move-state', state: 'error', logError: true };
}

export interface IncomingNemhandelMessage {
  readonly uuid: string;
  readonly errorCode: number | string | null;
  /** The IAP error message, used in the move log. */
  readonly errorMessage?: string | null;
  readonly documentType: string | null;
  readonly state: string | null;
}

export type NemhandelMessageStatusUpdate =
  | { readonly kind: 'retry'; readonly uuid: string }
  | {
      readonly kind: 'response-state';
      readonly uuid: string;
      readonly state: string;
      readonly logError: boolean;
    }
  | {
      readonly kind: 'move-state';
      readonly uuid: string;
      readonly state: string;
      readonly log: string | null;
    };

export interface NemhandelMessageStatusResult {
  readonly processedUuids: readonly string[];
  readonly updates: readonly NemhandelMessageStatusUpdate[];
}

/**
 * _nemhandel_process_messages_status (account_edi_proxy_user.py:401-417):
 * errors go through _nemhandel_process_error_status; an ApplicationResponse
 * updates the response state, anything else updates the move state and logs.
 */
export function processNemhandelMessageStatuses(input: {
  readonly messages: readonly IncomingNemhandelMessage[];
  readonly recordKinds: Readonly<Record<string, NemhandelRecordKind>>;
}): NemhandelMessageStatusResult {
  const processedUuids: string[] = [];
  const updates: NemhandelMessageStatusUpdate[] = [];
  for (const message of input.messages) {
    const recordKind = input.recordKinds[message.uuid];
    if (!recordKind) throw new Error(`unknown Nemhandel record for ${message.uuid}`);
    if (message.errorCode !== null) {
      const decision = nemhandelProcessErrorStatus({ errorCode: message.errorCode, recordKind });
      if (decision.kind === 'retry') {
        updates.push({ kind: 'retry', uuid: message.uuid });
        continue;
      }
      if (decision.kind === 'response-state') {
        updates.push({
          kind: 'response-state',
          uuid: message.uuid,
          state: decision.state,
          logError: decision.logError,
        });
      } else {
        updates.push({
          kind: 'move-state',
          uuid: message.uuid,
          state: decision.state,
          log: `Nemhandel error: ${message.errorMessage ?? ''}`,
        });
      }
      processedUuids.push(message.uuid);
      continue;
    }
    const state = message.state ?? '';
    if (message.documentType === 'ApplicationResponse') {
      updates.push({
        kind: 'response-state',
        logError: false,
        uuid: message.uuid,
        state: state as 'not_serviced' | 'error',
      });
    } else {
      updates.push({
        kind: 'move-state',
        uuid: message.uuid,
        state,
        log: `Nemhandel status update: ${state}`,
      });
    }
    processedUuids.push(message.uuid);
  }
  return { processedUuids, updates };
}
