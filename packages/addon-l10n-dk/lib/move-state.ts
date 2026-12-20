// Pure Nemhandel state decisions from l10n_dk/models/account_move.py and
// l10n_dk/models/nemhandel_response.py. No ORM: moves and responses are plain
// values and the caller writes the result.
// Sources:
//   account_move.py:9-24    nemhandel_move_state selection
//   account_move.py:28-48   _compute_nemhandel_move_state
//   account_move.py:50-60   _compute_nemhandel_can_send_response
//   account_move.py:88-94   action_cancel_nemhandel_documents
//   nemhandel_response.py   the response model selections

export type NemhandelMoveState =
  | 'ready'
  | 'to_send'
  | 'processing'
  | 'done'
  | 'BusinessAccept'
  | 'BusinessReject'
  | 'error';

export type NemhandelResponseCode = 'BusinessAccept' | 'BusinessReject';
export type NemhandelResponseState = 'processing' | 'done' | 'error' | 'not_serviced';

export interface NemhandelSelectionOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

/** account_move.py:10-18: the Nemhandel status selection. */
export const NEMHANDEL_MOVE_STATES: readonly NemhandelSelectionOption<NemhandelMoveState>[] = [
  { value: 'ready', label: 'Ready to send' },
  { value: 'to_send', label: 'Queued' },
  { value: 'processing', label: 'Pending Reception' },
  { value: 'done', label: 'Done' },
  { value: 'BusinessAccept', label: 'Approved' },
  { value: 'BusinessReject', label: 'Rejected' },
  { value: 'error', label: 'Error' },
];

/** nemhandel_response.py: the response code selection. */
export const NEMHANDEL_RESPONSE_CODES: readonly NemhandelSelectionOption<NemhandelResponseCode>[] =
  [
    { value: 'BusinessAccept', label: 'Approval' },
    { value: 'BusinessReject', label: 'Rejection' },
  ];

/** nemhandel_response.py: the response state selection. */
export const NEMHANDEL_RESPONSE_STATES: readonly NemhandelSelectionOption<NemhandelResponseState>[] =
  [
    { value: 'processing', label: 'Pending Reception' },
    { value: 'done', label: 'Done' },
    { value: 'error', label: 'Error' },
    { value: 'not_serviced', label: 'Not Serviced' },
  ];

export interface NemhandelResponseRow {
  readonly responseCode: NemhandelResponseCode;
  readonly nemhandelState: NemhandelResponseState | null;
}

/**
 * _compute_nemhandel_move_state (account_move.py:28-48): a done response's code
 * wins; a posted sale document of a receiving company with a valid partner is
 * ready; a draft sale document resets unless already processing/done; anything
 * else keeps its state.
 */
export function nemhandelMoveState(input: {
  readonly responses: readonly NemhandelResponseRow[];
  readonly companyProxyState: string | null;
  readonly partnerVerificationState: string | null;
  readonly moveState: string | null;
  readonly isSaleDocument: boolean;
  readonly current: NemhandelMoveState | null;
}): NemhandelMoveState | null {
  const validStatus = input.responses
    .filter((response) => response.nemhandelState === 'done')
    .map((response) => response.responseCode);
  if (validStatus.length > 0) {
    return validStatus[0];
  }
  if (
    input.companyProxyState === 'receiver' &&
    input.partnerVerificationState === 'valid' &&
    input.moveState === 'posted' &&
    input.isSaleDocument &&
    !input.current
  ) {
    return 'ready';
  }
  if (
    input.moveState === 'draft' &&
    input.isSaleDocument &&
    input.current !== 'processing' &&
    input.current !== 'done'
  ) {
    return null;
  }
  return input.current;
}

/**
 * _compute_nemhandel_can_send_response (account_move.py:50-60): an incoming
 * invoice/refund with a message uuid, a response-capable partner and no
 * response still awaiting a business answer.
 *
 * Odoo's filter is `state == 'not_serviced' or state != 'error'`, which keeps
 * every state except 'error' (and is true for an unset state); it is ported
 * verbatim as the same predicate.
 */
export function nemhandelCanSendResponse(input: {
  readonly messageUuid: string | null;
  readonly moveType: string;
  readonly responses: readonly NemhandelResponseRow[];
  readonly partnerResponseSupport: boolean;
}): boolean {
  const blockingResponse = input.responses.some(
    (response) => response.nemhandelState === 'not_serviced' || response.nemhandelState !== 'error',
  );
  return Boolean(
    input.messageUuid &&
    (input.moveType === 'in_invoice' || input.moveType === 'in_refund') &&
    !blockingResponse &&
    input.partnerResponseSupport,
  );
}

/**
 * action_cancel_nemhandel_documents (account_move.py:88-94): a move already
 * sent to the proxy cannot be cancelled. Returns the error message or null.
 */
export function nemhandelCancelError(
  states: readonly (NemhandelMoveState | null)[],
): string | null {
  if (states.some((state) => state === 'processing' || state === 'done')) {
    return 'Cannot cancel an entry that has already been sent to Nemhandel';
  }
  return null;
}
