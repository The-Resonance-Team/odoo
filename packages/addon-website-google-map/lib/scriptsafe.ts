// Script-safe JSON embedding, a port of odoo.tools.json.scriptsafe.dumps
// (odoo-old/odoo/tools/json.py), used by the website_google_map controller at
// controllers/main.py:71 to inline partner data in a <script> tag.

const SCRIPT_SAFE_REPLACEMENTS: Readonly<Record<string, string>> = {
  '&': '\\u0026',
  '<': '\\u003c',
  '>': '\\u003e',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

// json.dumps defaults to ensure_ascii=True, so every non-ASCII code unit is a
// \uXXXX escape. JSON.stringify keeps them raw; this restores the escape.
function escapeNonAscii(char: string): string {
  return '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0');
}

// scriptsafe.dumps: JSON with HTML-unsafe characters and the JavaScript line
// separators unicode-escaped, so the result can be embedded in a script tag.
// JSON.stringify's compact separators differ from json.dumps' ', '/': ' only
// in whitespace, which does not change the parsed value.
export function dumpScriptSafe(value: unknown): string {
  const json = JSON.stringify(value);
  if (json === undefined) {
    throw new Error('scriptsafe.dumps: value is not JSON serializable');
  }
  return json
    .replace(/[\u0080-\uffff]/g, escapeNonAscii)
    .replace(/[<>&\u2028\u2029]/g, (char) => SCRIPT_SAFE_REPLACEMENTS[char]);
}
