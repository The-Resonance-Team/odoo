// Python string semantics used by the ported decisions.
// Source: odoo-old/addons/google_address_autocomplete/controllers/google_address_autocomplete.py
// len() at :99 and :187 counts code points; str.replace() at :90-93 replaces every occurrence.

/** Python len(str): Unicode code points, where JavaScript .length counts UTF-16 units. */
export function codePointLength(value: string): number {
  return [...value].length;
}

/** Python value.replace(search, ''): removes every occurrence of a literal search. */
export function removeEvery(value: string, search: string): string {
  return search === '' ? value : value.split(search).join('');
}
