// Shared plain-value types for the Saudi POS e-invoicing port.
//
// Source: odoo-old/addons/l10n_sa_edi_pos (Odoo 20 @ 67611077d3ee). Recordsets
// and ORM fields become plain values here; Odoo's `False` is null.

/** A database id. Odoo's integer ids stay numbers. */
export type Id = number;

/**
 * A ZATCA EDI state. Odoo's Selection `False` is null, and an absent value is
 * undefined when a caller does not provide it.
 */
export type EdiState = string | null | undefined;

/** One alert entry as the POS reads it from `_l10n_sa_alerts`. */
export interface ZatcaAlertLike {
  readonly message: string;
}
