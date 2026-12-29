// Python value semantics for the values auth_totp_mail embeds in signed
// messages and e-mails: repr(str) and str.capitalize().
// Source: CPython object.__repr__ for str and str.capitalize.

/**
 * repr(str): single quotes unless the text has a single quote and no double
 * quote; backslash, the quote, newline, carriage return, tab and non-printable
 * characters are escaped. Printable non-ASCII characters stay as they are.
 */
export function pyStrRepr(text: string): string {
  const quote = text.includes("'") && !text.includes('"') ? '"' : "'";
  let quoted = quote;
  for (const char of text) {
    const code = char.codePointAt(0) ?? 0;
    if (char === '\\' || char === quote) {
      quoted += `\\${char}`;
    } else if (char === '\n') {
      quoted += '\\n';
    } else if (char === '\r') {
      quoted += '\\r';
    } else if (char === '\t') {
      quoted += '\\t';
    } else if (code < 32 || code === 127) {
      quoted += `\\x${code.toString(16).padStart(2, '0')}`;
    } else {
      quoted += char;
    }
  }
  return quoted + quote;
}

/**
 * str.capitalize(): the first character upper-case, every other character
 * lower-case. Odoo uses it on the user-agent platform and browser names.
 */
export function pythonCapitalize(text: string): string {
  if (text.length === 0) {
    return text;
  }
  const [first, ...rest] = Array.from(text);
  return first.toUpperCase() + rest.join('').toLowerCase();
}
