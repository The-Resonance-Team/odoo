import { describe, expect, test } from 'bun:test';

import {
  buildBlogJsonLd,
  buildBlogPostJsonLd,
  buildBlogPostWebsiteMeta,
  extractCoverImage,
  jsonLdSchemaKinds,
} from '../index';

function naive(year: number, month: number, day: number): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(10, 20, 30, 0);
  return date;
}

describe('blog structured data', () => {
  test('extractCoverImage strips url() and quotes', () => {
    // _default_website_meta (website_blog.py:309-320); the three cover
    // formats of test_blog_social_image.
    expect(
      extractCoverImage(
        `{"background-image": "url('/website_blog/static/src/img/cover_1.webp')", "opacity": "0"}`,
      ),
    ).toBe('/website_blog/static/src/img/cover_1.webp');
    expect(extractCoverImage('{"background-image": "url(\\"/2.webp\\")"}')).toBe('/2.webp');
    expect(extractCoverImage('{"background-image": "url(/3.webp)"}')).toBe('/3.webp');
    expect(extractCoverImage('{}')).toBe('');
    expect(extractCoverImage({ 'background-image': 'none' })).toBe('');
  });

  test('buildBlogPostWebsiteMeta fills the opengraph overrides', () => {
    const meta = buildBlogPostWebsiteMeta({
      subtitle: 'Sub',
      publishedDate: naive(2024, 1, 1),
      writeDate: naive(2024, 2, 2),
      tagNames: ['a', 'b'],
      coverProperties: `{"background-image": "url(\'/1.webp\')"}`,
      name: 'Post',
    });
    expect(meta.defaultMetaDescription).toBe('Sub');
    expect(meta.defaultOpengraph).toMatchObject({
      'og:description': 'Sub',
      'og:type': 'article',
      'og:image': '/1.webp',
      'og:title': 'Post',
      'article:tag': ['a', 'b'],
    });
  });

  test('buildBlogJsonLd mirrors the blog JSON-LD', () => {
    expect(
      buildBlogJsonLd({
        baseUrl: 'https://example.com',
        blogUrl: 'https://example.com/blog/news',
        name: 'News',
        subtitle: 'All the news',
      }),
    ).toEqual({
      '@type': 'Blog',
      '@id': 'https://example.com/blog/news/#blog',
      name: 'News',
      url: 'https://example.com/blog/news',
      publisher: { '@id': 'https://example.com/#organization' },
      description: 'All the news',
    });
    expect(
      buildBlogJsonLd({ baseUrl: 'https://example.com', blogUrl: '/blog', name: 'Blog' }),
    ).not.toHaveProperty('description');
  });

  test('buildBlogPostJsonLd prefers the cover and falls back to content images', () => {
    // test_blog_post_jsonld_image_from_content: the first content image is
    // used even when hosted elsewhere.
    const externalImage = 'https://download.odoocdn.com/icons/website/static/description/icon.svg';
    const base = {
      baseUrl: 'https://example.com',
      postUrl: 'https://example.com/blog/news/hello',
      blogUrl: 'https://example.com/blog/news',
      name: 'Hello',
      writeDate: naive(2024, 2, 2),
      tagNames: [],
    };
    expect(
      buildBlogPostJsonLd({ ...base, content: `<p><img src="${externalImage}"></p>` }).image,
    ).toBe(externalImage);
    expect(
      buildBlogPostJsonLd({
        ...base,
        imagePath: '/web/image/blog.post/1',
        content: `<img src="/other.png">`,
      }).image,
    ).toBe('https://example.com/web/image/blog.post/1');
  });

  test('buildBlogPostJsonLd fills dates, keywords, language and word count', () => {
    const values = buildBlogPostJsonLd({
      baseUrl: 'https://example.com',
      postUrl: 'https://example.com/blog/news/hello',
      blogUrl: 'https://example.com/blog/news',
      name: 'Hello',
      writeDate: naive(2024, 2, 2),
      publishedDate: naive(2024, 1, 1),
      tagNames: ['one', 'two'],
      teaser: 'A teaser',
      content: '<h2>Test Content</h2>',
      lang: 'pt_BR',
    });
    expect(values).toMatchObject({
      '@type': 'BlogPosting',
      '@id': 'https://example.com/blog/news/hello/#blogpost',
      headline: 'Hello',
      url: 'https://example.com/blog/news/hello',
      dateModified: '2024-02-02T10:20:30+00:00',
      datePublished: '2024-01-01T10:20:30+00:00',
      publisher: { '@id': 'https://example.com/#organization' },
      isPartOf: { '@id': 'https://example.com/blog/news/#blog' },
      keywords: 'one, two',
      description: 'A teaser',
      inLanguage: 'pt-BR',
      wordCount: 2,
    });
  });

  test('jsonLdSchemaKinds follows the detail/index branching', () => {
    // blog.post._get_jsonld_dict (website_blog.py:451-468).
    expect(jsonLdSchemaKinds({ isDetailPage: true, hasCurrentBlog: true, hasPosts: true })).toEqual(
      ['post'],
    );
    expect(
      jsonLdSchemaKinds({ isDetailPage: false, hasCurrentBlog: true, hasPosts: true }),
    ).toEqual(['blog', 'collection']);
    expect(
      jsonLdSchemaKinds({ isDetailPage: false, hasCurrentBlog: false, hasPosts: false }),
    ).toEqual([]);
    expect(
      jsonLdSchemaKinds({ isDetailPage: false, hasCurrentBlog: false, hasPosts: true }),
    ).toEqual(['collection']);
  });

  test('buildBlogPostJsonLd author is organization, company or person', () => {
    const base = {
      baseUrl: 'https://example.com',
      postUrl: '/blog/news/hello',
      blogUrl: '/blog/news',
      name: 'Hello',
      writeDate: null,
      tagNames: [],
    };
    expect(
      buildBlogPostJsonLd({
        ...base,
        author: { id: 3, displayName: 'Website Co', isCompany: true },
        companyPartnerId: 3,
      }).author,
    ).toEqual({ '@id': 'https://example.com/#organization' });
    expect(
      buildBlogPostJsonLd({
        ...base,
        author: { id: 4, displayName: 'Other Co', isCompany: true, imagePath: '/logo.png' },
        companyPartnerId: 3,
      }).author,
    ).toEqual({
      '@type': 'Organization',
      '@id': 'https://example.com/#company-4',
      name: 'Other Co',
      logo: 'https://example.com/logo.png',
    });
    expect(
      buildBlogPostJsonLd({
        ...base,
        author: { id: 5, displayName: 'Jane', isCompany: false, website: 'https://jane.dev' },
      }).author,
    ).toEqual({
      '@type': 'Person',
      '@id': 'https://example.com/#author-5',
      name: 'Jane',
      url: 'https://jane.dev',
    });
    expect(buildBlogPostJsonLd(base).author).toBeUndefined();
  });
});
