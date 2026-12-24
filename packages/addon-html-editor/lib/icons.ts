// Pure port of the icon search in tools.py.
// Source: odoo-old/addons/html_editor/tools.py:88-128 (commit 67611077d3ee).
// The icon catalogue, translations, env and lang stay with the caller.

/**
 * Remove accents the way odoo.tools.remove_accents does (NFKD, drop combining
 * marks).
 */
export function removeAccents(text: string): string {
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * `normalize_icon_text`: accent-insensitive, case-insensitive search key.
 * Python uses str.casefold; toLowerCase differs only for a few ligatures.
 */
export function normalizeIconText(text: string): string {
  return removeAccents(text.toLowerCase());
}

export type IconIndex = ReadonlyArray<readonly [name: string, haystack: string]>;

/** `ICONS_INDEX`: each icon name with its normalized "name tags" haystack. */
export function buildIconIndex(icons: Record<string, { tags: string }>): IconIndex {
  return Object.entries(icons).map(
    ([name, icon]) => [name, normalizeIconText(`${name} ${icon.tags}`)] as const,
  );
}

/**
 * `search_icons`: every icon whose name or English tags contain every needle
 * word, or whose translated tags contain the words the English haystack
 * misses. An empty needle yields every icon.
 */
export function searchIcons(
  index: IconIndex,
  needle = '',
  translatedTags: Record<string, string> = {},
): string[] {
  const terms = normalizeIconText(needle).split(/\s+/).filter(Boolean);
  if (!terms.length) {
    return index.map(([name]) => name);
  }
  const matches: string[] = [];
  for (const [name, haystack] of index) {
    const missing = terms.filter((term) => !haystack.includes(term));
    if (missing.length) {
      const translated = normalizeIconText(translatedTags[name] ?? '');
      if (missing.some((term) => !translated.includes(term))) {
        continue;
      }
    }
    matches.push(name);
  }
  return matches;
}
