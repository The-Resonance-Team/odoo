// Pure port of the Argentina POS configuration decisions.
//
// Source: odoo-old/addons/l10n_ar_pos/models/pos_config.py (Odoo 20 @
// 67611077d3ee) and the PosStore default-partner patch in
// static/src/app/services/pos_store.js:17-22. Recordsets, XML-id resolution,
// ORM writes and the SQL partner query stay in the caller: these functions
// decide values and the rows the query is asked for.

import type { Id, PosDataRecord } from './types';

/**
 * `get_limited_partners_loading` (pos_config.py:7-11): the limited partner
 * rows must also include the anonymous final consumer (`l10n_ar.par_cfa`),
 * which the caller resolves to `consumidorFinalId`. Odoo compares SQL row
 * tuples, so the id is appended unless a one-column row `(id,)` is already
 * present; a wider row holding the same id does not count as a match.
 * Returns a new list of rows and leaves the input untouched.
 */
export function limitedPartnerRows(
  rows: readonly (readonly Id[])[],
  consumidorFinalId: Id,
): Id[][] {
  const result = rows.map((row) => [...row]);
  if (!result.some((row) => row.length === 1 && row[0] === consumidorFinalId)) {
    result.push([consumidorFinalId]);
  }
  return result;
}

/**
 * `_load_pos_data_read` (pos_config.py:13-18): when at least one record is
 * read and the company country is Argentina, the first record carries the
 * anonymous final consumer id in `_consumidor_final_anonimo_id` (overwriting
 * an existing value, like Odoo's dict assignment). Odoo checks
 * `self.env.company.country_id.code`, not the config's company.
 *
 * Returns a new array with a copied first record; the other records are
 * shared (Odoo mutates the first dict in place).
 */
export function posDataRead(
  records: readonly PosDataRecord[],
  companyCountryCode: string | null,
  consumidorFinalId: Id,
): PosDataRecord[] {
  if (records.length === 0 || companyCountryCode !== 'AR') {
    return [...records];
  }
  const [first, ...rest] = records;
  return [{ ...first, _consumidor_final_anonimo_id: consumidorFinalId }, ...rest];
}

/** Input of `defaultPartnerId`. */
export interface DefaultPartnerInput {
  readonly isAr: boolean;
  /** `config._consumidor_final_anonimo_id`. */
  readonly consumidorFinalId: Id;
  /** The base `PosStore.getDefaultPartnerId()` answer. */
  readonly basePartnerId: Id | null;
}

/**
 * `PosStore.getDefaultPartnerId` (pos_store.js:17-22): an Argentine POS
 * defaults to the anonymous final consumer; any other POS keeps the base
 * implementation's answer, passed in as `basePartnerId`.
 */
export function defaultPartnerId(input: DefaultPartnerInput): Id | null {
  return input.isAr ? input.consumidorFinalId : input.basePartnerId;
}
