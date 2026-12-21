/**
 * Minimal gettext .po reader for the l10n_mn Mongolian translations.
 *
 * Only what the Odoo export uses is handled: '#:' source references,
 * 'msgid'/'msgstr' with quoted continuation lines, and the standard escapes.
 */

export interface PoEntry {
  readonly refs: readonly string[];
  readonly msgid: string;
  readonly msgstr: string;
}

function unquote(line: string): string {
  const start = line.indexOf('"');
  const end = line.lastIndexOf('"');
  if (start < 0 || end <= start) return '';
  const raw = line.slice(start + 1, end);
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const c = raw[i] as string;
    if (c !== '\\') {
      out += c;
      continue;
    }
    const next = raw[i + 1];
    i += 1;
    if (next === 'n') out += '\n';
    else if (next === 't') out += '\t';
    else if (next === '"') out += '"';
    else if (next === '\\') out += '\\';
    else if (next !== undefined) out += next;
  }
  return out;
}

export function parsePo(text: string): PoEntry[] {
  const entries: PoEntry[] = [];
  let refs: string[] = [];
  let msgid: string | null = null;
  let msgstr: string | null = null;
  let mode: 'msgid' | 'msgstr' | null = null;

  const flush = (): void => {
    if (msgid !== null && msgstr !== null && msgid !== '') {
      entries.push({ refs, msgid, msgstr });
    }
    refs = [];
    msgid = null;
    msgstr = null;
    mode = null;
  };

  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('#:')) {
      if (msgid !== null) flush();
      for (const ref of line.slice(2).trim().split(/\s+/)) {
        if (ref) refs.push(ref);
      }
      continue;
    }
    if (line.startsWith('#') || line.trim() === '') {
      if (line.trim() === '' && msgid !== null && msgstr !== null) flush();
      continue;
    }
    if (line.startsWith('msgid ')) {
      if (msgid !== null && msgstr !== null) flush();
      msgid = unquote(line);
      msgstr = null;
      mode = 'msgid';
      continue;
    }
    if (line.startsWith('msgstr ')) {
      msgstr = unquote(line);
      mode = 'msgstr';
      continue;
    }
    if (line.startsWith('"') && mode === 'msgid') {
      msgid = (msgid ?? '') + unquote(line);
    } else if (line.startsWith('"') && mode === 'msgstr') {
      msgstr = (msgstr ?? '') + unquote(line);
    }
  }
  flush();
  return entries;
}

/** Map 'model:<model>,<field>:l10n_mn.<xmlid>' to its po entry. */
export function poByRef(entries: readonly PoEntry[]): Map<string, PoEntry> {
  const map = new Map<string, PoEntry>();
  for (const entry of entries) {
    if (!entry.msgstr) continue;
    for (const ref of entry.refs) map.set(ref, entry);
  }
  return map;
}
