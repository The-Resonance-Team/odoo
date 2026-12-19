// Pure ports of the website search details of Odoo 20 website_slides.
// Sources: odoo-old/addons/website_slides/models/slide_channel.py
// (_search_get_detail, _search_render_results) and slide_slide.py
// (_search_get_detail, _search_render_results), plus
// odoo/tools/misc.py:format_duration. The searches, the tag resolution and the
// rendering are the caller's; the detail dictionaries and domains are ported.

import type { Domain } from './domain';
import { pad2, roundHalfEven } from './numbers';

/** One field mapping of a website search detail. */
export interface SearchMappingEntry {
  readonly name: string;
  readonly type: 'text' | 'html' | 'tags';
  readonly match?: boolean;
  readonly truncate?: boolean;
  readonly html?: boolean;
}

/** The dictionary `_search_get_detail` returns. */
export interface SearchDetail {
  readonly model: string;
  readonly baseDomain: Domain;
  readonly searchFields: readonly string[];
  readonly fetchFields: readonly string[];
  readonly mapping: Readonly<Record<string, SearchMappingEntry>>;
  readonly icon: string;
  readonly groupName: string;
  readonly sequence: number;
  readonly order?: string;
}

/**
 * `slide.channel._search_get_detail` (slide_channel.py:1059-1098): the base
 * domain is the website domain AND visible channels; a "my" search adds
 * membership, each tag group ANDs its tags (OR inside a group, from the
 * caller), and a slide category filter keeps channels having at least one.
 */
export function channelSearchDetail(values: {
  readonly websiteDomain: Domain;
  readonly isMember?: boolean;
  readonly tagIdsByGroup?: readonly (readonly bigint[])[];
  readonly slideCategory?: string | null;
  readonly modelFieldNames?: readonly string[];
  readonly groupName?: string;
}): SearchDetail {
  const domain: unknown[] = [values.websiteDomain, [['is_visible', '=', true]]];
  if (values.isMember) domain.push([['is_member', '=', true]]);
  for (const tagIds of values.tagIdsByGroup ?? []) {
    if (tagIds.length > 0) domain.push([['tag_ids', 'in', tagIds]]);
  }
  if (
    values.slideCategory &&
    (values.modelFieldNames ?? []).includes(`nbr_${values.slideCategory}`)
  ) {
    domain.push([[`nbr_${values.slideCategory}`, '>', 0]]);
  }
  return {
    model: 'slide.channel',
    baseDomain: domain as Domain,
    searchFields: ['name', 'tag_ids.name', 'description_short'],
    fetchFields: ['name', 'website_url', 'total_time', 'description_short'],
    mapping: {
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'website_url', type: 'text', truncate: false },
      search_item_metadata: { name: 'total_time', type: 'text' },
      image_url: { name: 'image_url', type: 'html' },
      tags: { name: 'tag_ids', type: 'tags', match: true },
      description: { name: 'description_short', type: 'text', html: true, match: true },
    },
    icon: 'school',
    groupName: values.groupName ?? 'Courses',
    sequence: 80,
  };
}

/**
 * `slide.slide._search_get_detail` (slide_slide.py:1339-1358): the website
 * domain only, and the order flips to descending when the requested order
 * contains `name desc`.
 */
export function slideSearchDetail(values: {
  readonly websiteDomain: Domain;
  readonly order: string;
  readonly groupName?: string;
}): SearchDetail {
  return {
    model: 'slide.slide',
    baseDomain: [values.websiteDomain],
    searchFields: ['name', 'tag_ids.name', 'description'],
    fetchFields: ['id', 'name', 'description'],
    mapping: {
      name: { name: 'name', type: 'text', match: true },
      website_url: { name: 'url', type: 'text', truncate: false },
      tags: { name: 'tag_ids', type: 'tags', match: true },
      description: { name: 'description', type: 'text', html: true, match: true },
    },
    icon: 'shopping_cart',
    order: values.order.includes('name desc') ? 'name desc, id desc' : 'name asc, id desc',
    groupName: values.groupName ?? 'Course Slides',
    sequence: 70,
  };
}

/**
 * `format_duration` (odoo/tools/misc.py:1627-1638): a float of hours as
 * `HH:MM` (or `-HH:MM`). The minutes are rounded (Python round) and 60 rolls
 * over into an hour.
 */
export function formatDuration(value: number): string {
  const totalMinutes = Math.abs(value) * 60;
  let hours = Math.floor(totalMinutes / 60);
  let minutes = roundHalfEven(totalMinutes - hours * 60);
  if (minutes === 60) {
    minutes = 0;
    hours += 1;
  }
  return `${value < 0 ? '-' : ''}${pad2(hours)}:${pad2(minutes)}`;
}

/**
 * `slide.channel._search_render_results` (slide_channel.py:1100-1107): the tag
 * read values, the channel image URL, and the duration formatted only when
 * non-zero.
 */
export function channelSearchRenderResult(values: {
  readonly id: bigint;
  readonly tags: readonly { readonly id: bigint; readonly name: string }[];
  readonly totalTime: number;
}): {
  readonly tagIds: readonly { readonly id: bigint; readonly name: string }[];
  readonly imageUrl: string;
  readonly totalTime: number | string;
} {
  return {
    tagIds: values.tags,
    imageUrl: `/web/image/slide.channel/${values.id}/image_128`,
    totalTime: values.totalTime ? formatDuration(values.totalTime) : values.totalTime,
  };
}

/**
 * `slide.slide._search_render_results` icon map (slide_slide.py:1360-1377):
 * the category chooses the icon, `description` when unknown.
 */
export function slideSearchIcon(slideCategory: string): string {
  const icons: Record<string, string> = {
    infographic: 'image',
    article: 'article',
    presentation: 'picture_as_pdf',
    document: 'picture_as_pdf',
    video: 'play_circle',
    quiz: 'help',
    link: 'code',
  };
  return icons[slideCategory] ?? 'description';
}
