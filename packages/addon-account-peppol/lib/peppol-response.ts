// Pure ports of the Odoo 20 account_peppol Peppol business responses.
// Source: odoo-old/addons/account_peppol/models/account_edi_proxy_user.py
//   _peppol_extract_response_info :260-298
//   _peppol_import_response      :300-329
// The XML parsing, the clarification search and the ORM creates/logs are the
// caller's; the functions take parsed nodes and plain values.

export interface ClarificationRef {
  readonly listIdentifier?: string | null;
  readonly code?: string | null;
  readonly name?: string | null;
  readonly description?: string | null;
}

export interface ResponseStatusNode {
  readonly reasonCode?: { readonly listId?: string | null; readonly text?: string | null } | null;
  readonly reason?: string | null;
}

export type ClarificationBucket = 'OPStatusReason' | 'OPStatusAction' | 'other';

/**
 * The per-Status branch of _peppol_extract_response_info
 * (account_edi_proxy_user.py:268-287), given already parsed XML nodes and the
 * clarification records. Both code and reason present uses the reason text;
 * only a code is resolved through the clarification table; only a reason is
 * matched against name or description.
 */
export function classifyResponseStatus(
  node: ResponseStatusNode,
  clarifications: readonly ClarificationRef[],
): { readonly bucket: ClarificationBucket; readonly message: string } | null {
  const reasonCode = node.reasonCode;
  const reason = node.reason;
  if (reasonCode && reason !== null && reason !== undefined) {
    if (reasonCode.listId === 'OPStatusReason' || reasonCode.listId === 'OPStatusAction') {
      return { bucket: reasonCode.listId, message: reason };
    }
    return null;
  }
  if (reasonCode) {
    if (reasonCode.listId === 'OPStatusReason' || reasonCode.listId === 'OPStatusAction') {
      const clarification = clarifications.find(
        (item) => item.listIdentifier === reasonCode.listId && item.code === reasonCode.text,
      );
      return {
        bucket: reasonCode.listId,
        message: clarification?.name ?? reasonCode.text ?? '',
      };
    }
    return null;
  }
  if (reason !== null && reason !== undefined) {
    const clarification = clarifications.find(
      (item) => reason === item.name || reason === item.description,
    );
    const bucket =
      clarification?.listIdentifier === 'OPStatusReason' ||
      clarification?.listIdentifier === 'OPStatusAction'
        ? clarification.listIdentifier
        : 'other';
    return { bucket, message: reason };
  }
  return null;
}

export interface ClarificationMessages {
  readonly OPStatusReason: readonly string[];
  readonly OPStatusAction: readonly string[];
  readonly other: readonly string[];
}

/**
 * The rejection message of _peppol_extract_response_info
 * (account_edi_proxy_user.py:289-306): Reasons, Suggested actions and
 * Miscellaneous sections joined by <br/>. formatList is the caller's locale.
 */
export function buildRejectionMessage(
  messages: ClarificationMessages,
  formatListFn: (items: readonly string[]) => string = defaultFormatList,
): string {
  const sections: string[] = [];
  if (messages.OPStatusReason.length) {
    sections.push(`<b>Reasons:</b><br>${formatListFn(messages.OPStatusReason)}`);
  }
  if (messages.OPStatusAction.length) {
    sections.push(`<b>Suggested actions:</b><br>${formatListFn(messages.OPStatusAction)}`);
  }
  if (messages.other.length) {
    sections.push(`<b>Miscellaneous:</b><br>${formatListFn(messages.other)}`);
  }
  return sections.join('<br/>');
}

function defaultFormatList(items: readonly string[]): string {
  if (items.length <= 1) {
    return items[0] ?? '';
  }
  if (items.length === 2) {
    return `${items[0]} and ${items[1]}`;
  }
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

export interface ImportResponseInput {
  readonly originMoveId?: number | null;
  readonly responseCode: string;
  readonly knownResponseCodes: readonly string[];
  readonly uuid: string;
  readonly state: string;
  readonly rejectionMessage: string;
}

/**
 * _peppol_import_response (account_edi_proxy_user.py:300-329): a found origin
 * move and a known BLR code create the response record; a done response also
 * logs the rejection details, or the acknowledgement/approval notice.
 */
export function planPeppolImportResponse(input: ImportResponseInput): {
  readonly create?: {
    readonly peppolMessageUuid: string;
    readonly responseCode: string;
    readonly peppolState: string;
    readonly moveId: number;
  };
  readonly logBody?: string;
} {
  if (!input.originMoveId || !input.knownResponseCodes.includes(input.responseCode)) {
    return {};
  }
  const create = {
    peppolMessageUuid: input.uuid,
    responseCode: input.responseCode,
    peppolState: input.state,
    moveId: input.originMoveId,
  };
  if (input.state !== 'done') {
    return { create };
  }
  if (input.responseCode === 'RE') {
    return {
      create,
      logBody: `The Peppol receiver of this document has rejected it with the following information:<br/>${input.rejectionMessage}`,
    };
  }
  if (input.responseCode === 'AB' || input.responseCode === 'AP') {
    return {
      create,
      logBody:
        input.responseCode === 'AB'
          ? 'The Peppol receiver of this document replied that he has received it.'
          : 'The Peppol receiver of this document replied that he has accepted it.',
    };
  }
  return { create };
}
