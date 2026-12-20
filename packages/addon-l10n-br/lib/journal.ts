// Pure port of l10n_br/models/account_journal.py.
//
// Source: odoo-old/addons/l10n_br/models/account_journal.py (Odoo 20 @
// 67611077d3ee). Recordsets, ORM fields and translations stay in the caller.

/**
 * `_compute_display_name` (account_journal.py:13-19): a journal with an
 * invoice series prefixes its display name with `<series>-`.
 *
 * `serial` is `l10n_br_invoice_serial`; Odoo only prefixes journals in
 * `filtered('l10n_br_invoice_serial')`, so an empty value leaves the name
 * untouched.
 */
export function journalDisplayName(serial: string | null | undefined, displayName: string): string {
  return serial ? `${serial}-${displayName}` : displayName;
}
