import type { FieldType, FieldValue } from './types';

/**
 * Python value rendering used by the certification hash.
 *
 * `_getattrstring` ends with `str(field_value)` on the values returned by
 * `read(load='')` (models/pos.py:103-111), so the port has to reproduce
 * Python's `str` for the Odoo value types, not JavaScript's `String`.
 */

const FLOAT_TYPES: ReadonlySet<FieldType> = new Set(['float', 'monetary']);

/** Shortest round-trip digits of a positive finite number, as `d.ddd × 10^exponent`. */
function shortestDigits(value: number): { digits: string; exponent: number } {
  const text = value.toString();
  const [mantissa, exponentText] = text.split('e');
  const exponent = exponentText === undefined ? 0 : Number(exponentText);
  const dot = mantissa.indexOf('.');
  const intLength = dot === -1 ? mantissa.length : dot;
  let digits = dot === -1 ? mantissa : mantissa.slice(0, dot) + mantissa.slice(dot + 1);
  let leading = 0;
  while (leading < digits.length - 1 && digits[leading] === '0') leading += 1;
  digits = digits.slice(leading).replace(/0+$/, '');
  return { digits, exponent: intLength - 1 - leading + exponent };
}

function scientific(digits: string, exponent: number): string {
  const mantissa = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
  const sign = exponent < 0 ? '-' : '+';
  return `${mantissa}e${sign}${Math.abs(exponent).toString().padStart(2, '0')}`;
}

function fixed(digits: string, exponent: number): string {
  if (exponent >= 0) {
    if (digits.length <= exponent + 1)
      return digits + '0'.repeat(exponent + 1 - digits.length) + '.0';
    return `${digits.slice(0, exponent + 1)}.${digits.slice(exponent + 1)}`;
  }
  return `0.${'0'.repeat(-exponent - 1)}${digits}`;
}

/**
 * Python `str(float)` (i.e. `repr`): shortest round-trip digits, fixed
 * notation while the exponent is in [-4, 15], scientific otherwise, with a
 * two-digit signed exponent. Examples: `1.0`, `100.0`, `0.5`, `1e+16`,
 * `1e-05`.
 */
export function pythonFloatString(value: number): string {
  if (Number.isNaN(value)) return 'nan';
  if (value === Infinity) return 'inf';
  if (value === -Infinity) return '-inf';
  const negative = value < 0 || Object.is(value, -0);
  const magnitude = Math.abs(value);
  if (magnitude === 0) return negative ? '-0.0' : '0.0';
  const { digits, exponent } = shortestDigits(magnitude);
  const body =
    exponent >= 16 || exponent < -4 ? scientific(digits, exponent) : fixed(digits, exponent);
  return negative ? `-${body}` : body;
}

/** Python `str(list)` for a list of integer ids: `[1, 2]`, or `[]`. */
export function pythonListString(ids: readonly number[]): string {
  return `[${ids.map(String).join(', ')}]`;
}

/**
 * `str(value)` for one `read(load='')` value (models/pos.py:111).
 *
 * `false`/`null`/`undefined` are Odoo's unset value and render as `False`;
 * booleans as `True`/`False`; Float and Monetary fields through
 * `pythonFloatString` (Odoo's value is a Python float); other numbers as the
 * integer text Odoo produces for ids and Integer fields; strings unchanged.
 */
export function fieldValueToString(value: FieldValue, fieldType: FieldType): string {
  if (value === false || value === null || value === undefined) return 'False';
  if (value === true) return 'True';
  if (typeof value === 'number') {
    if (FLOAT_TYPES.has(fieldType) || !Number.isFinite(value)) return pythonFloatString(value);
    return String(value);
  }
  if (typeof value === 'string') return value;
  return pythonListString(value);
}

/**
 * The Many2many/One2many branch of `_getattrstring` (models/pos.py:104-110):
 * an empty value renders `[]`; otherwise the ids are intersected with the
 * ORM-sorted id list of the comodel, keeping that order (not the value's).
 *
 * `sortedIds` is `search([('id', 'in', ids)]).ids` from
 * `collect_sorted_relational_ids` (models/pos.py:113-133); a comodel missing
 * from the collected map behaves like Odoo's `.get(model_name, [])`, i.e. an
 * empty list.
 */
export function relationalValueToString(value: FieldValue, sortedIds: readonly number[]): string {
  const ids = Array.isArray(value) ? value : [];
  if (ids.length === 0) return '[]';
  const wanted = new Set(ids);
  return pythonListString(sortedIds.filter((id) => wanted.has(id)));
}
