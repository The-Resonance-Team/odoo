/**
 * Slug tools from http_routing's ir.http override.
 *
 * The base `_slugify` helper stays with the caller: the port takes an
 * already-slugified name (or a slugify function where the composition itself
 * is the addon behavior).
 */

/** Werkzeug route pattern for the model converter (no capture groups). */
export const UNSLUG_ROUTE_PATTERN =
  '(?:^|(?<=\\/))(?:(?:[^/#?-]{1,2}|[^/#?-][^/#?]+?[^/#?-])-)?(?:-?\\d+)(?=$|\\/|#|\\?)';

// Odoo's pattern, anchored like Python's re.match and with Python's `$`
// (which also matches before one trailing newline).
const UNSLUG_RE = new RegExp(
  '^(?:^|(?<=\\/))(?:([^/#?-]{1,2}|[^/#?-][^/#?]+?[^/#?-])-)?(-?\\d+)(?=\\n?$|\\/|#|\\?)',
);

export type Unslugged = { slug: string | null; id: number | null };

/** `_unslug`: the slug and numeric id of the last path component. */
export function unslug(value: string): Unslugged {
  const match = UNSLUG_RE.exec(value);
  if (!match) {
    return { slug: null, id: null };
  }
  return { slug: match[1] ?? null, id: Number(match[2]) };
}

/** `_unslug_url`: replace the last component with its id when it has one. */
export function unslugUrl(value: string): string {
  const parts = value.split('/');
  if (parts.length) {
    const { id } = unslug(parts[parts.length - 1]);
    if (id) {
      parts[parts.length - 1] = String(id);
      return parts.join('/');
    }
  }
  return value;
}

export type SlugPlan = { kind: 'slug'; slug: string } | { kind: 'error'; message: string };

/**
 * `_slug`: `<slugname>-<id>`, or the bare id when the name has no slug.
 * `identifier` and `name` come from a record or a name_search tuple; a
 * falsy identifier is Odoo's ValueError.
 */
export function planSlug(
  identifier: number | null | undefined,
  name: string | null | undefined,
  slugify: (value: string) => string,
): SlugPlan {
  if (!identifier) {
    return {
      kind: 'error',
      message: `Cannot slug non-existent record ${String(identifier)}`,
    };
  }
  const slugname = slugify(name || '');
  if (!slugname) {
    return { kind: 'slug', slug: String(identifier) };
  }
  return { kind: 'slug', slug: `${slugname}-${identifier}` };
}

/**
 * `ModelConverter.to_python`: negative ids exist for the slug regex, so an
 * unresolvable negative id is retried as its absolute value.
 */
export function resolveModelId(id: number, exists: boolean): number {
  return id < 0 && !exists ? Math.abs(id) : id;
}
