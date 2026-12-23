// Pure port of the AFIP responsibility type POS mixin.
//
// Source: odoo-old/addons/l10n_ar_pos/models/l10n_ar_afip_responsibility_type.py:10-12
// and static/src/app/services/pos_store.js:6-13 (Odoo 20 @ 67611077d3ee).
// The ORM model, pos.load.mixin and the POS model registry stay in the
// caller: these functions decide the loaded fields and the default record.

/**
 * `_load_pos_data_fields` (l10n_ar_afip_responsibility_type.py:10-12): only
 * the name is loaded. The method has no config dependency and returns a fresh
 * list in Odoo; a new array is returned here too.
 */
export function afipResponsibilityFields(): string[] {
  return ['name'];
}

/**
 * `PosStore.processServerData` (pos_store.js:6-13): for an Argentine POS the
 * first loaded AFIP responsibility record becomes
 * `this["l10n_ar.afip.responsibility.type"]`. `getFirst()` is undefined on an
 * empty model, and other POS leave the key unset.
 */
export function defaultAfipResponsibility<T>(isAr: boolean, first: T | undefined): T | undefined {
  return isAr ? first : undefined;
}
