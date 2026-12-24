// Structured data and website meta for blog.blog and blog.post.
// Source: odoo-old/addons/website_blog/models/website_blog.py
//   BlogBlog._prepare_jsonld_vals :112-125
//   BlogPost._default_website_meta :309-320
//   BlogPost._prepare_jsonld_vals :394-439
// (pinned 20.0 checkout, commit 67611077d3ee).

import { formatIsoDatetime } from './dates';
import { imagesFromHtml, textFromHtml } from './html';

/**
 * `_default_website_meta` cover image (:318): the background-image of the
 * cover properties JSON, `url(...)` stripped and quotes trimmed. The default
 * is 'none', which leaves the empty string.
 */
export function extractCoverImage(
  coverProperties: string | Readonly<Record<string, unknown>>,
): string {
  const values =
    typeof coverProperties === 'string'
      ? (JSON.parse(coverProperties) as Record<string, unknown>)
      : coverProperties;
  const backgroundImage = values['background-image'] ?? 'none';
  return String(backgroundImage)
    .slice(4, -1)
    .replace(/^["']+|["']+$/g, '');
}

/**
 * `_default_website_meta` (:309-320): the opengraph overrides and the meta
 * description. published_date and write_date stay plain values.
 */
export function buildBlogPostWebsiteMeta(input: {
  readonly subtitle: string | null;
  readonly publishedDate: Date | null;
  readonly writeDate: Date | null;
  readonly tagNames: readonly string[];
  readonly coverProperties: string;
  readonly name: string;
}): {
  defaultOpengraph: Record<string, unknown>;
  defaultMetaDescription: string | null;
} {
  return {
    defaultOpengraph: {
      'og:description': input.subtitle,
      'og:type': 'article',
      'article:published_time': input.publishedDate,
      'article:modified_time': input.writeDate,
      'article:tag': [...input.tagNames],
      'og:image': extractCoverImage(input.coverProperties),
      'og:title': input.name,
    },
    defaultMetaDescription: input.subtitle,
  };
}

/** `_prepare_jsonld_vals` of blog.blog (:112-125). */
export function buildBlogJsonLd(input: {
  readonly baseUrl: string;
  readonly blogUrl: string;
  readonly name: string;
  readonly subtitle?: string | null;
}): Record<string, unknown> {
  const values: Record<string, unknown> = {
    '@type': 'Blog',
    '@id': `${input.blogUrl}/#blog`,
    name: input.name,
    url: input.blogUrl,
    publisher: { '@id': `${input.baseUrl}/#organization` },
  };
  if (input.subtitle) {
    values.description = input.subtitle;
  }
  return values;
}

export type JsonLdSchemaKind = 'post' | 'blog' | 'collection';

/**
 * `_get_jsonld_dict` (website_blog.py:451-468): a detail page only appends the
 * post schema; the index appends the current blog and, when posts exist, the
 * collection page. The collection page values come from the website mixin.
 */
export function jsonLdSchemaKinds(input: {
  readonly isDetailPage: boolean;
  readonly hasCurrentBlog: boolean;
  readonly hasPosts: boolean;
}): JsonLdSchemaKind[] {
  if (input.isDetailPage) {
    return ['post'];
  }
  const kinds: JsonLdSchemaKind[] = [];
  if (input.hasCurrentBlog) {
    kinds.push('blog');
  }
  if (input.hasPosts) {
    kinds.push('collection');
  }
  return kinds;
}

export interface BlogPostAuthorInput {
  readonly id: number;
  readonly displayName: string;
  readonly isCompany: boolean;
  readonly website?: string | null;
  /** website_id.image_url(partner, 'image_128'), a path. */
  readonly imagePath?: string | null;
}

export interface BlogPostJsonLdInput {
  readonly baseUrl: string;
  readonly postUrl: string;
  readonly blogUrl: string;
  readonly name: string;
  readonly writeDate: Date | null;
  readonly publishedDate?: Date | null;
  readonly tagNames: readonly string[];
  readonly teaser?: string | null;
  /** _get_image_url(), a path; base_url is prepended like Odoo. */
  readonly imagePath?: string | null;
  readonly content?: string | null;
  readonly author?: BlogPostAuthorInput | null;
  /** The website's company partner id, compared with the author. */
  readonly companyPartnerId?: number | null;
  readonly lang?: string | null;
}

function isoDateTime(value: Date | null): string | null {
  return value ? formatIsoDatetime(value) : null;
}

/** `_prepare_jsonld_vals` of blog.post (:394-439). */
export function buildBlogPostJsonLd(input: BlogPostJsonLdInput): Record<string, unknown> {
  const values: Record<string, unknown> = {
    '@type': 'BlogPosting',
    '@id': `${input.postUrl}/#blogpost`,
    headline: input.name,
    url: input.postUrl,
    dateModified: isoDateTime(input.writeDate),
    publisher: { '@id': `${input.baseUrl}/#organization` },
    isPartOf: { '@id': `${input.blogUrl}/#blog` },
  };
  if (input.publishedDate) {
    values.datePublished = isoDateTime(input.publishedDate);
  }
  if (input.tagNames.length) {
    values.keywords = input.tagNames.join(', ');
  }
  if (input.teaser) {
    values.description = input.teaser;
  }
  let imageUrl: string | null = null;
  if (input.imagePath) {
    imageUrl = `${input.baseUrl}${input.imagePath}`;
  } else if (input.content) {
    imageUrl = imagesFromHtml(input.content, input.baseUrl)[0] ?? null;
  }
  if (imageUrl) {
    values.image = imageUrl;
  }
  if (input.lang) {
    values.inLanguage = input.lang.replaceAll('_', '-');
  }
  if (input.content) {
    const contentText = textFromHtml(input.content, true);
    if (contentText) {
      values.wordCount = contentText.split(/\s+/).length;
    }
  }
  const author = input.author;
  if (author) {
    if (author.isCompany && author.id === input.companyPartnerId) {
      values.author = { '@id': `${input.baseUrl}/#organization` };
    } else {
      const authorValues: Record<string, unknown> = {
        '@type': author.isCompany ? 'Organization' : 'Person',
        '@id': `${input.baseUrl}/#${author.isCompany ? 'company' : 'author'}-${author.id}`,
        name: author.displayName,
      };
      if (author.website) {
        authorValues.url = author.website;
      }
      if (author.isCompany && author.imagePath) {
        authorValues.logo = `${input.baseUrl}${author.imagePath}`;
      }
      values.author = authorValues;
    }
  }
  return values;
}
