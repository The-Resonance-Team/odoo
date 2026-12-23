/**
 * `pos.config` decisions from l10n_pe_pos/models/pos_config.py:7-18.
 */

/** One loaded partner entry: Odoo loads one-element tuples `(id,)`. */
export type PartnerLoadEntry = readonly number[];

/**
 * `get_limited_partners_loading` (pos_config.py:7-11): the anonymous final
 * consumer is always loaded, appended as a one-element tuple when absent.
 * Tuple equality means a longer entry containing the id does not count.
 * Odoo mutates the list returned by super; this returns a new list.
 */
export function limitedPartnersLoading(
  partnerIds: readonly PartnerLoadEntry[],
  consumidorFinalId: number,
): PartnerLoadEntry[] {
  const result = [...partnerIds];
  if (!result.some((entry) => entry.length === 1 && entry[0] === consumidorFinalId)) {
    result.push([consumidorFinalId]);
  }
  return result;
}

/** A loaded record, with the id the Peruvian override may add to the first one. */
export type PosDataReadRecord<T extends Record<string, unknown>> = T & {
  readonly _consumidor_final_anonimo_id?: number;
};

/**
 * `_load_pos_data_read` (pos_config.py:13-18): for a Peruvian company the
 * first loaded config record carries the anonymous final consumer id.
 * Odoo mutates the first record in place; this returns a new list with a new
 * first record and leaves the input untouched.
 */
export function applyConsumidorFinalToPosDataRead<T extends Record<string, unknown>>(
  readRecords: readonly T[],
  countryCode: string | null | undefined,
  consumidorFinalId: number,
): readonly PosDataReadRecord<T>[] {
  if (readRecords.length === 0 || countryCode !== 'PE') {
    return readRecords;
  }
  const [first, ...rest] = readRecords;
  return [{ ...first, _consumidor_final_anonimo_id: consumidorFinalId }, ...rest];
}
