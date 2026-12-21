// GST invoice-number rule 46(b) of Odoo 20's l10n_in
// (l10n_in/models/account_invoice.py:191-216).

import type { GstRegistrationType } from './gst';

export interface GstSequenceWarning {
  readonly title: string;
  readonly message: string;
}

const ALLOWED_NAME = /^[a-zA-Z0-9/-]+$/;

/**
 * `_onchange_name_warning` (account_invoice.py:192-216): an Indian GST-registered
 * company's sale invoice number warns when it is longer than 16 characters or
 * contains anything but letters, digits, '-' and '/'. Null when Odoo defers to
 * the standard warning.
 */
export function gstSequenceWarning(input: {
  readonly countryCode: string | null;
  readonly registrationType: GstRegistrationType | null;
  readonly journalType: string;
  readonly name: string | null | undefined;
}): GstSequenceWarning | null {
  if (
    input.countryCode !== 'IN' ||
    !input.registrationType ||
    input.journalType !== 'sale' ||
    !input.name ||
    (input.name.length <= 16 && ALLOWED_NAME.test(input.name))
  ) {
    return null;
  }
  return {
    title: 'Invalid sequence as per GST rule 46(b)',
    message:
      'The invoice number should not exceed 16 characters\n' +
      "and must only contain '-' (hyphen) and '/' (slash) as special characters",
  };
}
