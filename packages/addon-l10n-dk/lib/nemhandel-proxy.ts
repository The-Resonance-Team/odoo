// Pure Nemhandel proxy and registration decisions from
// l10n_dk/models/account_edi_proxy_user.py,
// wizard/nemhandel_registration.py and wizard/nemhandel_rejection_wizard.py.
// No ORM, HTTP or crypto: inputs are plain values.
// Sources:
//   account_edi_proxy_user.py:36-60   _call_nemhandel_proxy errors
//   account_edi_proxy_user.py:62-71   _check_user_on_alternative_service
//   account_edi_proxy_user.py:419-471 _nemhandel_send_response
//   account_edi_proxy_user.py:474-483 _nemhandel_get_participant_status
//   account_edi_proxy_user.py:524-527 _get_proxy_identification
//   wizard/nemhandel_registration.py:244-272 button_check_nemhandel_verification_code
//   wizard/nemhandel_rejection_wizard.py:16-20 button_send

/** account_edi_proxy_user.py:41-45 and registration.py:255-259: code -> message. */
export const NEMHANDEL_PROXY_ERRORS: Readonly<Record<string, string>> = {
  code_incorrect: 'The verification code is not correct',
  code_expired: 'This verification code has expired. Please request a new one.',
  too_many_attempts: 'Too many attempts to request an SMS code. Please try again later.',
};

/** account_edi_proxy_user.py:66-69: a participant already registered elsewhere. */
export const NEMHANDEL_ALTERNATIVE_SERVICE_ERROR =
  'A participant with these details has already been registered on the network. ' +
  'If you have previously registered to an alternative Nemhandel service, please deregister';

/**
 * _call_nemhandel_proxy error line (account_edi_proxy_user.py:56-59): the known
 * code message, else the subject, else the data message, else a connection
 * error. Returns null when the response has no error.
 */
export function nemhandelProxyErrorMessage(input: {
  readonly hasError: boolean;
  readonly code: string | null;
  readonly subject: string | null;
  readonly dataMessage: string | null;
}): string | null {
  if (!input.hasError) {
    return null;
  }
  return (
    (input.code ? NEMHANDEL_PROXY_ERRORS[input.code] : undefined) ??
    input.subject ??
    input.dataMessage ??
    'Connection error, please try again later.'
  );
}

/**
 * _get_proxy_identification (account_edi_proxy_user.py:524-527): a Nemhandel
 * user is identified by its endpoint type and value.
 */
export function nemhandelProxyIdentification(input: {
  readonly identifierType: string | null;
  readonly identifierValue: string | null;
}):
  | { readonly identification: string; readonly error: null }
  | { readonly identification: null; readonly error: string } {
  if (!input.identifierType || !input.identifierValue) {
    return { identification: null, error: 'Please fill in the Identifier Type and Value.' };
  }
  return { identification: `${input.identifierType}:${input.identifierValue}`, error: null };
}

/**
 * _nemhandel_get_participant_status (account_edi_proxy_user.py:474-483): only
 * not_registered, receiver and rejected are stored; in_verification keeps the
 * current value (the proxy answer is ignored there).
 */
export function nemhandelParticipantStateUpdate(proxyState: string | null): string | null {
  if (proxyState === 'not_registered' || proxyState === 'receiver' || proxyState === 'rejected') {
    return proxyState;
  }
  return null;
}

/**
 * button_check_nemhandel_verification_code (wizard/nemhandel_registration.py:
 * 244-272): the state, six-digit code and warning-code checks before the
 * registration state becomes receiver. Returns the first error message or
 * null when the code is accepted.
 */
export function nemhandelVerificationCodeError(input: {
  readonly proxyState: string | null;
  readonly code: string | null;
  readonly warningCode: string | null;
}): string | null {
  if (input.proxyState !== 'in_verification') {
    return "Please first verify your phone number by clicking on 'Send a registration code by SMS'.";
  }
  if (!input.code || input.code.length !== 6) {
    return 'The verification code should contain six digits.';
  }
  if (input.warningCode) {
    return NEMHANDEL_PROXY_ERRORS[input.warningCode] ?? 'Connection error, please try again later.';
  }
  return null;
}

export interface ResponseMoveRef {
  readonly messageUuid: string | null;
  readonly partnerResponseSupport: boolean;
}

/**
 * _nemhandel_send_response target filter (account_edi_proxy_user.py:421):
 * only moves with a message uuid and a response-capable partner.
 */
export function nemhandelResponseTargets(
  moves: readonly ResponseMoveRef[],
): readonly ResponseMoveRef[] {
  return moves.filter((move) => move.messageUuid && move.partnerResponseSupport);
}

/** The status assertion of _nemhandel_send_response (:425). */
export function isNemhandelResponseStatus(
  status: string,
): status is 'BusinessAccept' | 'BusinessReject' {
  return status === 'BusinessAccept' || status === 'BusinessReject';
}

/**
 * The response log bodies of _nemhandel_send_response
 * (account_edi_proxy_user.py:437-470). Returns null when there is no message.
 */
export function nemhandelResponseLogMessage(input: {
  readonly status: 'BusinessAccept' | 'BusinessReject';
  readonly error: string | null;
  readonly source: 'proxy' | 'server' | 'success';
}): string {
  if (input.source === 'proxy') {
    return `An error occurred with the Nemhandel proxy while responding to this invoice's expeditor.<br>Response: ${input.status} - ${input.error ?? ''}`;
  }
  if (input.source === 'server') {
    return `An error occurred with the Nemhandel server while responding to this invoice's expeditor.<br>Status: ${input.status} - ${input.error ?? ''}`;
  }
  return input.status === 'BusinessAccept'
    ? 'A Nemhandel response was sent to the Nemhandel Access Point declaring you accepted this document.'
    : 'A Nemhandel response was sent to the Nemhandel Access Point declaring you rejected this document.';
}
