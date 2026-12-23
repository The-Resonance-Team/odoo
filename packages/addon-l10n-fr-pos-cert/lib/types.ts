/**
 * Plain value shapes shared by the ported decisions of Odoo 20's
 * `l10n_fr_pos_cert`.
 *
 * Odoo's `read(load='')` returns Python values; these types name the ones the
 * addon reads (models/pos.py:102-183): strings for Char/Selection/Datetime,
 * numbers for Integer/Float/Monetary and Many2one ids, booleans, `false` for an
 * unset field, and arrays of ids for One2many/Many2many.
 */

/** A record id, or `false` for an unset Many2one (Odoo's empty recordset). */
export type Id = number | false;

/** A field value as `read(load='')` returns it. */
export type FieldValue = string | number | boolean | null | undefined | readonly number[];

/** The field types the certification hash covers. */
export type FieldType =
  | 'char'
  | 'datetime'
  | 'selection'
  | 'boolean'
  | 'integer'
  | 'float'
  | 'monetary'
  | 'many2one'
  | 'one2many'
  | 'many2many';

/** An Odoo search domain: `[field, operator, value]` triples. */
export type Domain = readonly (readonly [string, string, unknown])[];
