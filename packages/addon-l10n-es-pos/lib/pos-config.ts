// Pure port of the Spain POS configuration decisions.
//
// Source: odoo-old/addons/l10n_es_pos/models/pos_config.py and
// models/res_company.py (Odoo 20 @ 67611077d3ee). Recordsets, ORM computes,
// access rights and the partner SQL query stay in the caller: these functions
// decide computed values and the fields loaded into the POS.

import type { Id } from './types';

/**
 * `_compute_is_spanish` (pos_config.py:19-22): the POS is Spanish when its
 * company is in Spain and a simplified invoice journal is configured. Odoo
 * assigns the journal recordset to a Boolean field, so an unset Many2one is
 * false and any set journal is true.
 */
export function isSpanishPos(input: {
  readonly companyCountryCode: string | null;
  readonly simplifiedInvoiceJournalId: Id | null;
}): boolean {
  return input.companyCountryCode === 'ES' && input.simplifiedInvoiceJournalId != null;
}

/**
 * `get_limited_partners_loading` (pos_config.py:28-34): the normally 100
 * loaded partners must also include the simplified invoice partner. Odoo
 * compares SQL row tuples, so the partner is appended unless a single-column
 * row `(id,)` is already present; a wider row does not count as a match.
 * Returns a new list and leaves the input untouched.
 */
export function limitedPartnerRows(
  rows: readonly (readonly Id[])[],
  simplifiedPartnerId: Id,
): Id[][] {
  const result = rows.map((row) => [...row]);
  if (!result.some((row) => row.length === 1 && row[0] === simplifiedPartnerId)) {
    result.push([simplifiedPartnerId]);
  }
  return result;
}

/**
 * `res.company._load_pos_data_fields` (res_company.py:7-12): for a Spanish
 * company the POS also loads the company address and the simplified invoice
 * limit. Odoo checks `self.env.company.country_id.code`, not the config's
 * company, so the caller passes that company's country code.
 */
export function posDataFields(
  fields: readonly string[],
  companyCountryCode: string | null,
): string[] {
  const params = [...fields];
  if (companyCountryCode === 'ES') {
    params.push('street', 'city', 'zip', 'l10n_es_simplified_invoice_limit');
  }
  return params;
}
