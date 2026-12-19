// Pure port of delivery.zip.prefix name normalization.
// Source: odoo-old/addons/delivery/models/delivery_zip_prefix.py:15-26.
// The unique(name) constraint (:28) is database storage, not behavior here.
//
// Odoo stores prefixes upper-case because the carrier address match compares
// them with partner.zip.upper() (delivery_carrier.py:282-295).

/** The create/write normalization applied to every prefix name. */
export function normalizeZipPrefix(name: string): string {
  return name.toUpperCase();
}

export interface ZipPrefixValues {
  readonly name?: string;
  readonly [key: string]: unknown;
}

/** create(vals_list): every `name` is uppercased before the insert. */
export function planZipPrefixCreate(valsList: readonly ZipPrefixValues[]): ZipPrefixValues[] {
  return valsList.map((vals) => ({ ...vals, name: normalizeZipPrefix(vals.name ?? '') }));
}

/** write(vals): a written `name` is uppercased. */
export function planZipPrefixWrite(vals: ZipPrefixValues): ZipPrefixValues {
  if (!('name' in vals)) return vals;
  return { ...vals, name: normalizeZipPrefix(vals.name ?? '') };
}
