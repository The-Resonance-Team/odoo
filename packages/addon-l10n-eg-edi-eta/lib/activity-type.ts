// Port of the ETA activity type display name.
//
// Source: odoo-old/addons/l10n_eg_edi_eta/models/eta_activity_type.py:14-16.

/** `_compute_display_name`: "code name", e.g. "8121 Legal activities". */
export function etaActivityTypeDisplayName(code: string, name: string): string {
  return `${code} ${name}`;
}
