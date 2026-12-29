// Pure port of Odoo's email address normalization used across mail_group.
// Source: odoo-old/odoo/tools/mail.py
//   email_normalize  :894-924
//   _normalize_email :927-958
// The address-list extraction follows Python's email.utils.getaddresses for
// the header forms mail_group receives ("Name <email>", plain addresses and
// comma lists); it is not a full RFC 5322 parser.

/** True when every code unit is ASCII, like Python's `str.encode('ascii')`. */
function isAscii(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    if (value.charCodeAt(index) > 0x7f) return false;
  }
  return true;
}

/** Split an address list on commas/semicolons outside quotes and angle brackets. */
function splitAddressList(text: string): string[] {
  const parts: string[] = [];
  let current = '';
  let quote: string | null = null;
  let angleDepth = 0;
  for (const char of text) {
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      current += char;
      continue;
    }
    if (char === '<') angleDepth += 1;
    if (char === '>') angleDepth = Math.max(0, angleDepth - 1);
    if ((char === ',' || char === ';') && angleDepth === 0) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  parts.push(current);
  return parts;
}

/** The addr-spec of one comma part, or null: the part of getaddresses we need. */
function extractAddress(part: string): string | null {
  const trimmed = part.trim();
  if (!trimmed) return null;
  const angle = trimmed.match(/<([^<>]*)>\s*$/);
  if (angle) return angle[1].trim() || null;
  if (!trimmed.includes('@')) return null;
  const token = trimmed
    .split(/\s+/)
    .filter((word) => word.includes('@'))
    .pop();
  return token?.replace(/^[("']+/, '').replace(/[)"'.,;:]+$/, '') || null;
}

/** `email_split` (mail.py:870-872): every address found in the text. */
export function emailSplit(text: string | false | null | undefined): string[] {
  if (!text) return [];
  return splitAddressList(text)
    .map(extractAddress)
    .filter((email): email is string => !!email && email.includes('@'));
}

/** `_normalize_email` (mail.py:927-958): lowercase an ASCII local part and the domain. */
function normalizeAddress(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 0) return email.toLowerCase();
  const localPart = email.slice(0, at);
  const domain = email.slice(at + 1);
  const local = isAscii(localPart) ? localPart.toLowerCase() : localPart;
  return `${local}@${domain.toLowerCase()}`;
}

/**
 * `email_normalize` in strict mode (mail.py:894-924): false when no address is
 * found or when more than one is found, otherwise the normalized address.
 * Non-ASCII local parts are kept as-is (SMTPUTF8).
 */
export function emailNormalize(text: string | false | null | undefined): string | false {
  const emails = emailSplit(text);
  if (emails.length !== 1) return false;
  return normalizeAddress(emails[0]);
}
