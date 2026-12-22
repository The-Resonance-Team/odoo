// Pure CPV code behavior of Odoo 20's l10n_ro_edi.
// Source: odoo-old/addons/l10n_ro_edi/models/cpv_code.py
//   _compute_display_name :17-19
//
// l10n_ro.cpv.code is master data loaded from data/l10n_ro.cpv.code.csv; its
// loading, the code uniqueness constraint and the product template link are
// out of scope.

/** _compute_display_name (cpv_code.py:17-19): "<code> <name>", name optional. */
export function cpvDisplayName(code: string, name?: string | null): string {
  return `${code} ${name || ''}`;
}
