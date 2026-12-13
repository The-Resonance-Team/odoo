// Email parsing helpers used by the survey invite wizard.
// Source: odoo-old/odoo/tools/mail.py (pinned 67611077d3ee)
//   email_split_tuples     :823-868
//   email_split            :870-873
//   email_split_and_format :875-878
//   email_normalize        :894-928
//   _normalize_email       :942-971
//   formataddr             :1048-1090
// The survey's own separator regex is survey_invite.py:14. Only the forms the
// survey invite uses are ported: IDNA domains and non-ASCII names (RFC 2047
// base64) are not encoded, and the RFC 2822 parser is simplified to an
// angle-address or a space-separated fallback.

export interface EmailTuple {
  readonly name: string;
  readonly email: string;
}

/** survey_invite.py:14: emails_split = re.compile(r"[;,\n\r]+"); split the text. */
export function splitEmailList(text: string): string[] {
  return text.split(/[;,\n\r]+/);
}

function parseChunk(chunk: string): EmailTuple {
  const trimmed = chunk.trim();
  const angle = trimmed.match(/^(.*)<([^<>]*)>\s*$/);
  if (angle) {
    const name = (angle[1] ?? '').trim().replace(/^"(.*)"$/, '$1');
    return { name, email: (angle[2] ?? '').trim() };
  }
  // _parse_based_on_spaces (:833-848): an unquoted 'name email@domain' pair.
  if (trimmed.includes('@') && /\s/.test(trimmed)) {
    const nameParts: string[] = [];
    let foundEmail = '';
    for (const token of trimmed.split(/\s+/)) {
      if (token.includes('@')) {
        foundEmail = token;
      } else {
        nameParts.push(token);
      }
    }
    if (foundEmail) {
      return { name: nameParts.join(' '), email: foundEmail };
    }
  }
  return { name: '', email: trimmed };
}

/** Split an address list on commas outside quotes and angle brackets. */
function splitAddressList(text: string): string[] {
  const parts: string[] = [];
  let current = '';
  let inQuote = false;
  let inAngle = false;
  for (const char of text) {
    if (char === '"') {
      inQuote = !inQuote;
    } else if (char === '<' && !inQuote) {
      inAngle = true;
    } else if (char === '>' && !inQuote) {
      inAngle = false;
    } else if (char === ',' && !inQuote && !inAngle) {
      parts.push(current);
      current = '';
      continue;
    }
    current += char;
  }
  parts.push(current);
  return parts;
}

/** email_split_tuples (:823-868): every pair with an '@', like getaddresses. */
export function parseEmailTuples(chunk: string): EmailTuple[] {
  if (!chunk) {
    return [];
  }
  const tuples: EmailTuple[] = [];
  for (const part of splitAddressList(chunk)) {
    const tuple = parseChunk(part);
    if (tuple.email && tuple.email.includes('@')) {
      tuples.push(tuple);
    }
  }
  return tuples;
}

/** email_split (:870-873). */
export function emailSplit(text: string): string[] {
  return parseEmailTuples(text).map((tuple) => tuple.email);
}

/**
 * formataddr (:1048-1090): '"Name" <local@domain>' with the name quoted and
 * escaped, or the bare address without a name. The domain is left as given
 * (IDNA encoding is not ported) and a non-ASCII name is not base64 encoded.
 */
export function formatAddress(name: string, address: string): string {
  const at = address.lastIndexOf('@');
  const local = at < 0 ? '' : address.slice(0, at);
  const domain = at < 0 ? address : address.slice(at + 1);
  if (name) {
    const escaped = name.replace(/[\\"]/g, '\\$&');
    return `"${escaped}" <${local}@${domain}>`;
  }
  return `${local}@${domain}`;
}

/** email_split_and_format (:875-878). */
export function emailSplitAndFormat(text: string): string[] {
  return parseEmailTuples(text).map((tuple) => formatAddress(tuple.name, tuple.email));
}

/** _normalize_email (:942-971): lower the ASCII local part and the domain. */
export function normalizeEmailAddress(email: string): string {
  const at = email.lastIndexOf('@');
  const local = at < 0 ? '' : email.slice(0, at);
  const domain = at < 0 ? email : email.slice(at + 1);
  const isAscii = [...local].every((char) => (char.codePointAt(0) ?? 0) < 0x80);
  const normalizedLocal = isAscii ? local.toLowerCase() : local;
  return `${normalizedLocal}@${domain.toLowerCase()}`;
}

/**
 * email_normalize (:894-928): null when no email is found, or when more than
 * one is found in strict mode, the normalized first one otherwise.
 */
export function emailNormalize(text: string, strict = true): string | null {
  const emails = emailSplit(text);
  if (emails.length === 0 || (strict && emails.length !== 1)) {
    return null;
  }
  return normalizeEmailAddress(emails[0] as string);
}
