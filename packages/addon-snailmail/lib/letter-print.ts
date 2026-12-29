// Pure ports of the snailmail.letter sending state machine.
// Source: odoo-old/addons/snailmail/models/snailmail_letter.py (pinned
// 67611077d3ee):
// - _snailmail_print                     :373-380
// - _snailmail_print_invalid_address     :382-395
// - _snailmail_print_valid_address       :397-456
// - snailmail_print                     :458-467
// - cancel                              :469-474
// - _snailmail_cron                     :476-491
// The writes, the commits, the IAP jsonrpc call and the notification update
// stay in the caller.

import type { Domain } from './domain';
import { ERROR_CODES, isLetterAddressComplete } from './letter';
import type { LetterState } from './letter';
import { getSnailmailErrorMessage, getSnailmailFailureType } from './snailmail-errors';

export const INVALID_ADDRESS_MESSAGE = 'The address of the recipient is not complete';

export interface LetterAddressFields {
  readonly street?: string | null;
  readonly city?: string | null;
  readonly zip?: string | null;
  readonly countryId?: number | bigint | null;
}

/** _snailmail_print (:374-375): the letters with a complete address. */
export function splitLettersByAddress<T extends LetterAddressFields>(
  letters: readonly T[],
): { readonly valid: T[]; readonly invalid: T[] } {
  const valid: T[] = [];
  const invalid: T[] = [];
  for (const letter of letters) {
    (isLetterAddressComplete(letter) ? valid : invalid).push(letter);
  }
  return { valid, invalid };
}

/** `if valid_address_letters and immediate` (:376): print now only when asked. */
export function shouldPrintLetters(validCount: number, immediate: boolean): boolean {
  return validCount > 0 && immediate;
}

/** Values written to a snailmail.letter. */
export interface LetterStateValues {
  readonly state?: LetterState;
  readonly errorCode?: string | null;
  readonly infoMsg?: string | null;
  readonly letterUid?: string | null;
}

/** Values written to the letter's mail.notification. */
export interface NotificationStateValues {
  readonly notificationStatus?: string;
  readonly failureType?: string | null;
  readonly failureReason?: string | null;
}

export interface LetterUpdatePlan {
  readonly letter: LetterStateValues;
  readonly notification: NotificationStateValues;
}

/** _snailmail_print_invalid_address (:382-395). */
export function planInvalidAddressUpdate(): LetterUpdatePlan {
  const error = 'MISSING_REQUIRED_FIELDS';
  return {
    letter: {
      state: 'error',
      errorCode: error,
      infoMsg: INVALID_ADDRESS_MESSAGE,
    },
    notification: {
      notificationStatus: 'exception',
      failureType: getSnailmailFailureType(error),
      failureReason: INVALID_ADDRESS_MESSAGE,
    },
  };
}

/** snailmail_print (:458-462): back to pending and ready before sending. */
export function planPrintStart(): LetterUpdatePlan {
  return {
    letter: { state: 'pending' },
    notification: {
      notificationStatus: 'ready',
      failureType: null,
      failureReason: null,
    },
  };
}

/** `if len(self) == 1` (:466): a batch prints through the cron instead. */
export function shouldPrintSingleLetter(letterCount: number): boolean {
  return letterCount === 1;
}

/** cancel (:469-474). */
export function planCancel(): LetterUpdatePlan {
  return {
    letter: { state: 'canceled', errorCode: null },
    notification: { notificationStatus: 'canceled' },
  };
}

/** Error codes retried by the cron (:479-485). */
export const CRON_RETRY_ERROR_CODES = [
  'TRIAL_ERROR',
  'CREDIT_ERROR',
  'ATTACHMENT_ERROR',
  'MISSING_REQUIRED_FIELDS',
] as const;

/** The domain _snailmail_cron searches: pending or retryable error letters. */
export function cronLettersDomain(): Domain {
  return [
    '|',
    ['state', '=', 'pending'],
    '&',
    ['state', '=', 'error'],
    ['error_code', 'in', [...CRON_RETRY_ERROR_CODES]],
  ];
}

/** (:487-488): a credit error stops the loop to avoid spam. */
export function shouldStopCronAfter(letter: { readonly errorCode?: string | null }): boolean {
  return letter.errorCode === 'CREDIT_ERROR';
}

/** One document of the IAP print response (:407-424). */
export interface PrintResponseDocument {
  readonly letterId: number | bigint;
  readonly sent?: boolean;
  readonly sendId?: string | null;
  readonly error?: string | null;
}

export interface PrintResponse {
  readonly requestCode: number;
  readonly reason?: string | null;
  readonly request: { readonly documents: readonly PrintResponseDocument[] };
}

export interface PrintResponseLetterPlan extends LetterUpdatePlan {
  readonly letterId: number | bigint;
}

export interface PrintResponsePlan {
  readonly letters: readonly PrintResponseLetterPlan[];
  /** How many times _send_success_notification is called (:407-411). */
  readonly successNotifications: number;
  /** How many times _send_no_credit_notification is called (:426-429). */
  readonly noCreditNotifications: number;
}

/** The success note of _snailmail_print_valid_address (:412-413). */
export function computeLetterAcceptedNote(sendId?: string | null): string {
  return `The document has been accepted by postal service provider and is being processed.<br>The tracking id is ${sendId}`;
}

/**
 * _snailmail_print_valid_address (:397-456): each response document either
 * marks its letter as processed or as an error. The caller passes the credit
 * URL used by the error message and performs the writes and notifications.
 */
export function planPrintResponse(response: PrintResponse, creditsUrl: string): PrintResponsePlan {
  const letters: PrintResponseLetterPlan[] = [];
  let successNotifications = 0;
  let noCreditNotifications = 0;
  for (const document of response.request.documents) {
    if (document.sent && response.requestCode === 200) {
      successNotifications += 1;
      letters.push({
        letterId: document.letterId,
        letter: {
          infoMsg: computeLetterAcceptedNote(document.sendId),
          letterUid: document.sendId ?? null,
          state: 'process',
          errorCode: null,
        },
        notification: {
          notificationStatus: 'process',
          failureType: null,
          failureReason: null,
        },
      });
      continue;
    }
    const error =
      response.requestCode === 200 ? (document.error ?? null) : (response.reason ?? null);
    if (error === 'CREDIT_ERROR') {
      noCreditNotifications += 1;
    }
    const note = `An error occurred when sending the document by post.<br>Error: ${getSnailmailErrorMessage(error ?? '', creditsUrl)}`;
    letters.push({
      letterId: document.letterId,
      letter: {
        infoMsg: note,
        state: 'error',
        errorCode:
          error && (ERROR_CODES as readonly string[]).includes(error) ? error : 'UNKNOWN_ERROR',
      },
      notification: {
        notificationStatus: 'exception',
        failureType: getSnailmailFailureType(error),
        failureReason: note,
      },
    });
  }
  return { letters, successNotifications, noCreditNotifications };
}
