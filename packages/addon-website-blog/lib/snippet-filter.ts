// website.snippet.filter blog extensions.
// Source: odoo-old/addons/website_blog/models/website_snippet_filter.py :12-63
// (pinned 20.0 checkout, commit 67611077d3ee).

import { formatDate, parseServerDatetime } from './dates';

export interface BlogPostSample {
  readonly cover_properties: string;
  readonly name: string;
  readonly subtitle: string;
  /** fields.Date value as 'YYYY-MM-DD'. */
  readonly published_date: string;
  readonly website_url: string;
}

function coverImage(source: string): string {
  return `{"background-image": "url('${source}')", "resize_class": "o_record_has_cover o_half_screen_height", "opacity": "0"}`;
}

function dateBefore(today: string, days: number): string {
  const parsed = parseServerDatetime(`${today} 00:00:00`);
  if (!parsed) {
    return today;
  }
  return formatDate(new Date(parsed.getTime() - days * 86_400_000));
}

/**
 * `_get_hardcoded_sample` for blog.post (:12-58): six demo posts, each
 * published one day further in the past. Translations are the caller's.
 */
export function blogPostSamples(today: string): BlogPostSample[] {
  return [
    ['Homeworking', 'How to stay productive', 'cover_3.webp'],
    ['Smart Homes', 'The control in your hands', 'cover_2.webp'],
    ['Asia', 'Underrated destinations', 'cover_6.webp'],
    ['Decoration', 'Stay minimalist', 'cover_5.webp'],
    ['Technology', 'Improve your everyday life', 'cover_4.webp'],
    ['Meetings', 'How to make them relevant', 'cover_7.webp'],
  ].map(([name, subtitle, image], index) => ({
    cover_properties: coverImage(`/website_blog/static/src/img/${image}`),
    name: name ?? '',
    subtitle: subtitle ?? '',
    published_date: dateBefore(today, index + 1),
    website_url: '',
  }));
}

/**
 * `_get_hardcoded_sample` merge loop (:49-53): the parent samples and the
 * blog samples are zipped to the longer length, later keys winning.
 */
export function mergeSamples<S extends Record<string, unknown>, D extends Record<string, unknown>>(
  samples: readonly S[],
  data: readonly D[],
): Record<string, unknown>[] {
  const length = Math.max(samples.length, data.length);
  const merged: Record<string, unknown>[] = [];
  for (let index = 0; index < length; index += 1) {
    merged.push({
      ...(samples[index % samples.length] ?? {}),
      ...(data[index % data.length] ?? {}),
    });
  }
  return merged;
}

/**
 * `default_get` (:60-63): the snippet filter field names for blog posts.
 * `defaults` is the parent result; `model` is the context model name.
 */
export function computeFieldNames(
  defaults: Readonly<Record<string, unknown>>,
  model: string | null | undefined,
): Readonly<Record<string, unknown>> {
  if ('field_names' in defaults && model === 'blog.post') {
    return { ...defaults, field_names: 'name,teaser,subtitle' };
  }
  return defaults;
}
