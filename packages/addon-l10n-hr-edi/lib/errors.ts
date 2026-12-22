// Error values of the Croatian e-invoicing port.
// Source: odoo-old/addons/l10n_hr_edi/tools/api.py:17-22 (MojEracunServiceError)
// and odoo-old/addons/l10n_hr_edi/models/sequence_mixin.py:41-55, 80-89
// (the ValidationError messages of the Croatian sequence format).

/**
 * MojEracunServiceError (tools/api.py:17-22): an error raised by the
 * MojEracun service layer with a short code and an optional message.
 * The HTTP client that raises it is out of scope; only the value is ported.
 */
export class MojEracunServiceError extends Error {
  readonly code: string;

  constructor(code: string, message?: string | null) {
    super(message || code);
    this.name = 'MojEracunServiceError';
    this.code = code;
  }
}

/**
 * The ValidationError raised by the Croatian sequence overrides
 * (sequence_mixin.py:41-55, 80-89). The message is Odoo's English source
 * string; translations are not ported.
 */
export class HrSequenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HrSequenceError';
  }
}
