/**
 * Shared value types of the l10n_ar_pos port.
 *
 * Odoo works on recordsets; these modules work on plain values. A database id
 * is a bigint, like the other localization ports in this repository.
 */

/** A database id. Odoo's integer ids are kept as bigint. */
export type Id = bigint;

/** One `_load_pos_data_read` record: field values keyed by field name. */
export type PosDataRecord = Record<string, unknown>;
