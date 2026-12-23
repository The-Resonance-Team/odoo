// Typed errors for the decisions Odoo reports by raising. Odoo distinguishes
// ValueError from UserError; here one error type carries a code, and the caller
// maps it to its own exception class.

export type LinkTrackerErrorCode = 'missing-url' | 'loop-url' | 'invalid-short-url-code';

export class LinkTrackerError extends Error {
  readonly code: LinkTrackerErrorCode;
  /** One message per offending value, when Odoo joins several. */
  readonly messages: readonly string[];

  constructor(
    code: LinkTrackerErrorCode,
    message: string,
    messages: readonly string[] = [message],
  ) {
    super(message);
    this.name = 'LinkTrackerError';
    this.code = code;
    this.messages = messages;
  }
}
