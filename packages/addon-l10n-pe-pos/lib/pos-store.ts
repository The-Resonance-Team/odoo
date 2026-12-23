/**
 * POS store decisions from l10n_pe_pos/static/src/app/services/pos_store.js:4-21.
 *
 * The Odoo code patches the browser PosStore service; these functions keep the
 * decisions on plain values and leave the service, recordsets and browser
 * state to the caller.
 */

/** The company shape the store reads: only its country code matters. */
export interface PosCompany {
  readonly country_id?: { readonly code?: string | null } | null;
}

/** `isPeruvianCompany` (pos_store.js:13-15): the company country is PE. */
export function isPeruvianCompany(company: PosCompany | null | undefined): boolean {
  return company?.country_id?.code === 'PE';
}

/**
 * `getDefaultPartnerId` (pos_store.js:16-21): in Peru the anonymous final
 * consumer is the default partner, otherwise the base value is kept. The
 * generic parameter keeps Odoo's value untouched (the id is undefined until
 * the server data loads).
 */
export function defaultPartnerId<T>(
  isPeru: boolean,
  consumidorFinalAnonimoId: T,
  fallbackId: T,
): T {
  return isPeru ? consumidorFinalAnonimoId : fallbackId;
}

/** The store properties copied from server data (pos_store.js:8-11). */
export interface PeruvianCityData {
  readonly 'res.city'?: unknown;
  readonly 'l10n_pe.res.city.district'?: unknown;
}

/**
 * `processServerData` (pos_store.js:6-12): for a Peruvian company the two
 * city models are exposed on the store under their model names. Returns the
 * properties to assign; an empty object for other companies.
 */
export function peruvianCityData(
  data: Readonly<Record<string, unknown>>,
  isPeru: boolean,
): PeruvianCityData {
  if (!isPeru) {
    return {};
  }
  return {
    'res.city': data['res.city'],
    'l10n_pe.res.city.district': data['l10n_pe.res.city.district'],
  };
}
