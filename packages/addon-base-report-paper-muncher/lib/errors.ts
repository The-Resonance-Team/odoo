// Error values shared by the paper-muncher ports.
// Odoo raises RuntimeError, ValueError, TimeoutError, AssertionError and
// IndexError from different places; the port keeps one error type with a
// stable code and the English source message, and callers translate.

export type PaperMuncherErrorCode = 'bin-not-found' | 'invalid-version' | 'protocol' | 'timeout';

export class PaperMuncherError extends Error {
  readonly code: PaperMuncherErrorCode;

  constructor(message: string, code: PaperMuncherErrorCode) {
    super(message);
    this.name = 'PaperMuncherError';
    this.code = code;
  }
}
