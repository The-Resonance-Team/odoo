// Pure ports of the slug helpers the Odoo 20 website_slides URL computes use.
// Sources: odoo/addons/base/models/ir_http.py (_slugify_one, _slugify),
// addons/http_routing/models/ir_http.py (_slug, _unslug),
// addons/website/models/ir_http.py (the seo_name override), and
// addons/website_slides/models/{slide_channel,slide_slide}.py for the paths.

/**
 * `ir.http._slugify_one` (odoo/addons/base/models/ir_http.py:195-214): a URL
 * slug keeps word characters (Unicode letters, digits and combining marks,
 * but not the underscore), turns each other character into a dash, collapses
 * dashes and lowercases. This is the python-slugify fallback; when that
 * library is installed Odoo prefers it, which is a documented gap.
 */
export function slugifyOne(value: string, maxLength?: number): string {
  const normalized = value.normalize('NFKC');
  const slug = [...normalized]
    .map((char) => (/[\p{M}\p{L}\p{N}]/u.test(char) && char !== '_' ? char : '-'))
    .join('')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .replace(/-+/g, '-');
  return maxLength === undefined ? slug : slug.slice(0, maxLength);
}

/**
 * `ir.http._slug` (addons/http_routing/models/ir_http.py:59-70): `<slug>-<id>`,
 * or just the id when the name has no slug. A missing id is a ValueError in
 * Odoo; here it throws.
 */
export function slugRecord(name: string | null, id: bigint | null): string {
  if (!id) throw new Error(`Cannot slug non-existent record ${id}`);
  const slug = slugifyOne(name ?? '');
  return slug ? `${slug}-${id}` : String(id);
}

/**
 * `website.ir.http._slug` (addons/website/models/ir_http.py:46-53): a record
 * with an id and an `seo_name` slugs that SEO name instead of its display
 * name; otherwise the generic slug applies.
 */
export function websiteSlug(values: {
  readonly id: bigint | null;
  readonly seoName: string | null;
  readonly displayName: string | null;
}): string {
  if (values.id && values.seoName) return slugRecord(values.seoName, values.id);
  return slugRecord(values.displayName, values.id);
}

/**
 * `ir.http._unslug` (addons/http_routing/models/ir_http.py:72-81): splits a
 * `<slug>-<id>` URL segment back into its slug and id. Always returns both
 * keys, null when the value does not match.
 */
export function unslug(value: string): {
  readonly slug: string | null;
  readonly id: number | null;
} {
  const match = /(?:^|(?<=\/))(?:([^/#?-]{1,2}|[^/#?-][^/#?]+?[^/#?-])-)?(-?\d+)(?=$|\/|#|\?)/.exec(
    value,
  );
  if (!match) return { slug: null, id: null };
  return { slug: match[1] ?? null, id: Number(match[2]) };
}

/**
 * `slide.channel._compute_website_url` (slide_channel.py:434-439): the course
 * page path, only for a saved record (Odoo skips the slug of a new record in
 * an onchange).
 */
export function channelWebsiteUrl(values: {
  readonly id: bigint | null;
  readonly slug: string;
}): string | null {
  return values.id ? `/slides/${values.slug}` : null;
}

/**
 * `slide.slide._compute_website_url` (slide_slide.py:533-538): the slide page
 * path, only for a saved record.
 */
export function slideWebsiteUrl(values: {
  readonly id: bigint | null;
  readonly slug: string;
}): string | null {
  return values.id ? `/slides/slide/${values.slug}` : null;
}

/**
 * `slide.slide._compute_website_share_url` (slide_slide.py:585-591): the
 * share link of a saved slide.
 */
export function slideShareUrl(values: {
  readonly id: bigint | null;
  readonly baseUrl: string;
}): string | null {
  return values.id ? `${values.baseUrl}/slides/slide/${values.id}/share` : null;
}
