// Pure ports of the Odoo 20 account_peppol business response sending.
// Source: odoo-old/addons/account_peppol/models/account_edi_proxy_user.py
//   _peppol_send_response :680-745
// and odoo-old/addons/account_peppol/wizard/peppol_rejection_wizard.py:32-45
//   (button_send).
// The HTTP call, the ORM creates and the chatter logs are the caller's.

export type PeppolResponseStatus = 'AB' | 'AP' | 'RE';

export interface ResponseReferenceMove {
  readonly id: number;
  readonly peppolMessageUuid?: string | null;
  readonly canSendResponse: boolean;
}

export interface ClarificationValue {
  readonly listIdentifier: string;
  /** Odoo stores False when the value is absent. */
  readonly code?: string | false | null;
  readonly name?: string | false | null;
}

/** The reference-move filter of _peppol_send_response (account_edi_proxy_user.py:683). */
export function filterResponseReferenceMoves(
  moves: readonly ResponseReferenceMove[],
): ResponseReferenceMove[] {
  return moves.filter((move) => Boolean(move.peppolMessageUuid) && move.canSendResponse);
}

/**
 * The validation of _peppol_send_response (account_edi_proxy_user.py:689-694)
 * and of the rejection wizard (peppol_rejection_wizard.py:33-34): a rejection
 * needs at least one OPStatusReason clarification.
 */
export function validatePeppolResponse(
  status: PeppolResponseStatus,
  clarifications: readonly ClarificationValue[] = [],
): string | null {
  if (
    status === 'RE' &&
    !clarifications.some((clarification) => clarification.listIdentifier === 'OPStatusReason')
  ) {
    return 'At least one reason must be given when rejecting a Peppol invoice.';
  }
  return null;
}

/** The clarification values of the rejection wizard (peppol_rejection_wizard.py:35-41). */
export function buildRejectionClarifications(
  reasons: readonly ClarificationValue[],
  actions: readonly ClarificationValue[],
): ClarificationValue[] {
  return [...reasons, ...actions].map((clarification) => ({
    listIdentifier: clarification.listIdentifier,
    code: clarification.code ?? false,
    name: clarification.name ?? false,
  }));
}

/** The translated status word of _peppol_send_response (account_edi_proxy_user.py:726-730). */
export function getResponseStatusString(status: PeppolResponseStatus): string {
  if (status === 'AB') {
    return 'received';
  }
  if (status === 'AP') {
    return 'accepted';
  }
  return 'rejected';
}

export interface ResponseMessage {
  readonly message_uuid?: string;
  readonly error?: { readonly message?: string } | null;
}

export interface PeppolResponsePlan {
  readonly createValues: readonly {
    readonly peppolMessageUuid: string;
    readonly responseCode: PeppolResponseStatus;
    readonly peppolState: 'processing';
    readonly moveId: number;
  }[];
  readonly sentMoveIds: readonly number[];
  readonly unsentMoveIds: readonly number[];
  readonly messageBodies: Readonly<Record<number, string>>;
}

/**
 * The response-to-move pairing of _peppol_send_response
 * (account_edi_proxy_user.py:710-745): messages are zipped with the reference
 * moves in order; a message with a uuid creates a processing response and
 * marks its move sent; every other move is unsent, with the message error
 * appended when present.
 */
export function planPeppolResponseMessages(input: {
  readonly referenceMoves: readonly ResponseReferenceMove[];
  readonly status: PeppolResponseStatus;
  readonly responseMessages: readonly ResponseMessage[];
}): PeppolResponsePlan {
  const createValues: {
    peppolMessageUuid: string;
    responseCode: PeppolResponseStatus;
    peppolState: 'processing';
    moveId: number;
  }[] = [];
  const sentMoveIds: number[] = [];
  const unsentMoveIds: number[] = [];
  const messageBodies: Record<number, string> = {};
  const statusString = getResponseStatusString(input.status);
  const sentMessage = `A Peppol response was sent to the Peppol Access Point declaring you ${statusString} this document.`;
  const unsentMessage = `A Peppol response declaring you ${statusString} this document could not be sent to the Peppol Access Point.`;
  const paired = Math.min(input.referenceMoves.length, input.responseMessages.length);
  input.referenceMoves.forEach((move, index) => {
    const message = index < paired ? input.responseMessages[index] : undefined;
    if (message?.message_uuid) {
      createValues.push({
        peppolMessageUuid: message.message_uuid,
        responseCode: input.status,
        peppolState: 'processing',
        moveId: move.id,
      });
      sentMoveIds.push(move.id);
      messageBodies[move.id] = sentMessage;
    } else {
      unsentMoveIds.push(move.id);
      const error = message?.error?.message;
      messageBodies[move.id] = error ? `${unsentMessage}<br/>${error}` : unsentMessage;
    }
  });
  return { createValues, sentMoveIds, unsentMoveIds, messageBodies };
}
