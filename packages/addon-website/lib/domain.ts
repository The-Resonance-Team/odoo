// Small domain helpers shared by the website port. Odoo references are to the
// pinned Odoo 20 checkout.

export type DomainLeaf = [field: string, operator: string, value: unknown];

/** The SQL '=ilike' operator: case-insensitive LIKE with % and _ wildcards. */
export function ilikeMatch(value: string, pattern: string): boolean {
  let source = '^';
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index];
    if (char === '\\') {
      index += 1;
      const escaped = pattern[index];
      source += escaped ? escapeRegExp(escaped) : '\\\\';
    } else if (char === '%') {
      source += '[\\s\\S]*';
    } else if (char === '_') {
      source += '.';
    } else {
      source += escapeRegExp(char);
    }
  }
  return new RegExp(`${source}$`, 'i').test(value);
}

/**
 * Escape a string before it is injected into a LIKE statement, like
 * odoo.tools.sql.escape_like_value (odoo/tools/sql.py:664-666) used by the
 * website search (website.py:2288-2300, mixins.py:905).
 */
export function escapeLikeValue(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The website multi-record domain: website_id in [False, *ids] (website.py:118-119). */
export function websiteDomain(websiteIds: readonly number[]): DomainLeaf {
  return ['website_id', 'in', [false, ...websiteIds]];
}
