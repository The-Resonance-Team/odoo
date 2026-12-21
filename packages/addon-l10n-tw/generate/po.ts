/**
 * Minimal PO reader for the l10n_tw zh_TW translation file.
 *
 * Odoo translates a record by matching a PO entry's `model:<model>,<field>:<xmlid>`
 * reference (i18n/zh_TW.po). Only the references the generators need are kept:
 * report and column names, which the XML leaves untranslated.
 */

export interface PoEntry {
  readonly refs: readonly string[];
  readonly msgid: string;
  readonly msgstr: string;
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if (!trimmed.startsWith('"')) return '';
  try {
    return JSON.parse(trimmed) as string;
  } catch {
    return trimmed.slice(1, -1);
  }
}

export function parsePo(text: string): PoEntry[] {
  const entries: PoEntry[] = [];
  let refs: string[] = [];
  let msgid = '';
  let msgstr = '';
  let field: 'msgid' | 'msgstr' | null = null;
  const flush = (): void => {
    if (refs.length > 0 || msgid !== '') entries.push({ refs, msgid, msgstr });
    refs = [];
    msgid = '';
    msgstr = '';
    field = null;
  };
  for (const line of text.split('\n')) {
    if (line.trim() === '') {
      flush();
      continue;
    }
    if (line.startsWith('#:')) {
      for (const ref of line.slice(2).trim().split(/\s+/)) if (ref) refs.push(ref);
      continue;
    }
    if (line.startsWith('#')) continue;
    if (line.startsWith('msgid ')) {
      field = 'msgid';
      msgid += unquote(line.slice('msgid'.length));
      continue;
    }
    if (line.startsWith('msgstr ')) {
      field = 'msgstr';
      msgstr += unquote(line.slice('msgstr'.length));
      continue;
    }
    if (line.startsWith('msgid_plural')) {
      field = null;
      continue;
    }
    if (line.startsWith('"') && field) {
      if (field === 'msgid') msgid += unquote(line);
      else msgstr += unquote(line);
    }
  }
  flush();
  return entries;
}

/** Map reference -> translation for entries with a non-empty translation. */
export function translationsByRef(entries: readonly PoEntry[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const entry of entries) {
    if (!entry.msgstr) continue;
    for (const ref of entry.refs) map.set(ref, entry.msgstr);
  }
  return map;
}
