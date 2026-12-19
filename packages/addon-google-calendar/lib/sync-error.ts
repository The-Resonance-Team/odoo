// Pure ports of the Google Calendar API error decisions.
// Source: odoo-old/addons/google_calendar/models/google_event_sync.py
//   _google_error_handling :267-315 (pinned 67611077d3ee).
// Logging, chatter posts and the HTTP response stay in the caller;
// docs/diff/google-calendar.md maps the method.

/** Only 400 and 403 responses are handled by the sync (google_event_sync.py:269). */
export function isHandledGoogleError(statusCode: number): boolean {
  return statusCode === 400 || statusCode === 403;
}

export interface GoogleSyncErrorReasonInput {
  readonly statusCode: number;
  /** The raw response body. */
  readonly responseText: string;
  /** `response['error'].get('message')`. */
  readonly errorMessage: string | null;
}

/** The permission reason of a 403 forbiddenForNonOrganizer error. */
export const NON_ORGANIZER_REASON =
  "you don't seem to have permission to modify this event on Google Calendar";

/**
 * The reason of `_google_error_handling` (google_event_sync.py:286-290): the
 * forbiddenForNonOrganizer 403 has its own message, every other handled error
 * explains Google's message. A missing message prints like Python's None.
 */
export function computeGoogleSyncErrorReason(input: GoogleSyncErrorReasonInput): string {
  if (input.statusCode === 403 && input.responseText.includes('forbiddenForNonOrganizer')) {
    return NON_ORGANIZER_REASON;
  }
  return `Google gave the following explanation: ${input.errorMessage ?? 'None'}`;
}
