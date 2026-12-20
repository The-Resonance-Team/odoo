/**
 * `res.company.l10n_ke_oscu_is_active` compute.
 *
 * The community implementation always assigns False; the Enterprise OSCU
 * module overrides the compute when the company uses OSCU. This port models
 * only the community behavior.
 * Source: addons/l10n_ke/models/res_company.py:16-18.
 */
export function keOscuIsActive(): boolean {
  return false;
}
