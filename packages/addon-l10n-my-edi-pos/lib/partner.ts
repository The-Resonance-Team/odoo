// Pure partner extension of the PoS MyInvois flow.
// Source: odoo-old/addons/l10n_my_edi_pos/models/res_partner.py
// The ORM field and the controller stay in the caller.

import { frontendWritableFields } from '@odoo/addon-l10n-my-edi';

/**
 * `_get_frontend_writable_fields` (res_partner.py:7-12): the PoS flow lets the
 * frontend write the Malaysian TIN in addition to the base fields.
 */
export function posFrontendWritableFields(
  base: ReadonlySet<string> = frontendWritableFields(),
): Set<string> {
  const fields = new Set(base);
  fields.add('l10n_my_edi_malaysian_tin');
  return fields;
}
