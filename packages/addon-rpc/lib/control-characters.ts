// Port of the XML-RPC text sanitizing in addons/rpc.
// Source: odoo-old/addons/rpc/controllers/xmlrpc.py (pinned 67611077d3ee)
//   CONTROL_CHARACTERS          :31-32
//   OdooMarshaller.dump_unicode :99-101

/**
 * Code points XML 1.0 disallows in text: 0 to 31, excluding tab (9), newline
 * (10) and carriage return (13). Odoo keys a dict with them and deletes them
 * with `str.translate`.
 */
export const CONTROL_CHARACTER_CODES: readonly number[] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29,
  30, 31,
];

const CONTROL_CHARACTERS = new Set(CONTROL_CHARACTER_CODES);

/** `value.translate(CONTROL_CHARACTERS)`: drop the disallowed control characters. */
export function stripControlCharacters(value: string): string {
  let result = '';
  for (const character of value) {
    const code = character.codePointAt(0);
    if (code === undefined || !CONTROL_CHARACTERS.has(code)) {
      result += character;
    }
  }
  return result;
}
