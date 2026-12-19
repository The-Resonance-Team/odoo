// Odoo record slugs, used by the website event path values.
// Source: odoo-old/addons/website/models/ir_http.py:47-54 (the website
// override reading seo_name) and odoo-old/odoo/addons/base/models/ir_http.py
// :195-230 (slugify and _slug), pinned 67611077d3ee.

/**
 * `IrHttp._is_valid_char` (base ir_http.py:190-194): combining marks are kept,
 * and Python's Unicode `\w` is a letter or digit (the underscore is excluded).
 */
function isValidChar(char: string): boolean {
  if (/\p{M}/u.test(char)) {
    return true;
  }
  return /[\p{L}\p{N}]/u.test(char);
}

/**
 * `_slugify_one` (base ir_http.py:195-214) for the no-python-slugify fallback:
 * NFKC normalisation, every invalid character to a dash, boundary dashes
 * stripped, lowercased and duplicates collapsed.
 */
export function slugifyOne(value: string, maxLength?: number): string {
  const normalised = value.normalize('NFKC');
  let slug = Array.from(normalised)
    .map((char) => (isValidChar(char) ? char : '-'))
    .join('')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .replace(/-+/g, '-');
  if (maxLength !== undefined) {
    slug = Array.from(slug).slice(0, maxLength).join('');
  }
  return slug;
}

export interface RecordSlugInput {
  readonly id: bigint | number | null;
  /** `record.display_name`. */
  readonly displayName: string;
  /** `record.seo_name`, preferred when set on a saved record. */
  readonly seoName?: string | null;
}

/**
 * `ir.http._slug` (website ir_http.py:47-54, base :216-230): the seo name (or
 * display name) slugified, then the record id; the bare id when the slug is
 * empty.
 */
export function recordSlug(input: RecordSlugInput): string {
  if (!input.id) {
    throw new Error(`Cannot slug non-existent record ${input.id}`);
  }
  const name = input.seoName || input.displayName;
  const slug = slugifyOne(name || '');
  if (!slug) {
    return String(input.id);
  }
  return `${slug}-${input.id}`;
}
