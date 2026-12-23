/**
 * Odoo record names as error-message text.
 *
 * `recordset.mapped('name')` returns a Python list
 * (odoo-old/odoo/orm/models.py:5607-5649), and the l10n_ar_stock messages
 * interpolate it with `%(names)s`, which is `str(list)` and therefore the
 * repr of each element. This module reproduces that repr for the printable
 * document names Odoo stores in `stock.picking.name`.
 */

/** Python `repr(str)`: single quotes unless the value has one and no double quote. */
function pythonStringRepr(value: string): string {
  const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
  let result = quote;
  for (const character of value) {
    if (character === '\\') result += '\\\\';
    else if (character === quote) result += `\\${quote}`;
    else if (character === '\n') result += '\\n';
    else if (character === '\r') result += '\\r';
    else if (character === '\t') result += '\\t';
    else result += character;
  }
  return result + quote;
}

/** `str(recordset.mapped('name'))`, e.g. `['WH/OUT/00001', 'WH/OUT/00002']`. */
export function formatRecordNames(names: readonly string[]): string {
  return `[${names.map(pythonStringRepr).join(', ')}]`;
}
