import { describe, expect, test } from 'bun:test';

import { embedCodes, embedIncrementUrl, embedWebsiteName } from '../index';

// Odoo 20 source: website_slides/models/slide_slide.py:400-441,749-773 and
// slide_embed.py:19-22. Odoo cases: tests/test_embed_detection.py.

const base = {
  baseUrl: 'https://example.com',
  slideId: 42n,
  slideCategory: 'video',
  sourceType: 'local_file',
  videoSourceType: null,
  videoUrl: null,
  youtubeId: null,
  googleDriveId: null,
  vimeoId: null,
} as const;

describe('embedCodes (_compute_embed_code, :400-441)', () => {
  test('a YouTube video keeps its query and adds the light theme', () => {
    const codes = embedCodes({
      ...base,
      videoSourceType: 'youtube',
      videoUrl: 'https://youtu.be/W0JQcpGLSFw?t=10',
      youtubeId: 'W0JQcpGLSFw',
    });
    expect(codes.embedCode).toBe(
      '<iframe src="//www.youtube-nocookie.com/embed/W0JQcpGLSFw?t=10&theme=light" allowFullScreen="true" frameborder="0" aria-label="YouTube"></iframe>',
    );
    expect(codes.embedCodeExternal).toBe(codes.embedCode);
  });

  test('a YouTube video without query only gets the light theme', () => {
    expect(
      embedCodes({
        ...base,
        videoSourceType: 'youtube',
        videoUrl: 'https://youtu.be/W0JQcpGLSFw',
        youtubeId: 'W0JQcpGLSFw',
      }).embedCode,
    ).toContain('?theme=light');
  });

  test('a Google Drive video uses the Drive preview', () => {
    expect(
      embedCodes({
        ...base,
        videoSourceType: 'google_drive',
        googleDriveId: 'drive-id',
      }).embedCode,
    ).toBe(
      '<iframe src="//drive.google.com/file/d/drive-id/preview" allowFullScreen="true" frameborder="0" aria-label="Google Drive"></iframe>',
    );
  });

  test('a restricted Vimeo video passes its token as h', () => {
    expect(
      embedCodes({ ...base, videoSourceType: 'vimeo', vimeoId: '545859999/94dd03ddb0' }).embedCode,
    ).toBe(
      '<iframe src="https://player.vimeo.com/video/545859999?h=94dd03ddb0&badge=0&amp;autopause=0&amp;player_id=0" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen aria-label="Vimeo"></iframe>',
    );
  });

  test('a regular Vimeo video has no h parameter', () => {
    expect(embedCodes({ ...base, videoSourceType: 'vimeo', vimeoId: '545859999' }).embedCode).toBe(
      '<iframe src="https://player.vimeo.com/video/545859999?badge=0&amp;autopause=0&amp;player_id=0" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen aria-label="Vimeo"></iframe>',
    );
  });

  test('an external Drive document uses the Drive preview', () => {
    expect(
      embedCodes({
        ...base,
        slideCategory: 'infographic',
        sourceType: 'external',
        googleDriveId: 'doc-id',
      }).embedCode,
    ).toContain('//drive.google.com/file/d/doc-id/preview');
  });

  test('a local document embeds both viewers in a 420x315 iframe', () => {
    const codes = embedCodes({ ...base, slideCategory: 'document' });
    expect(codes.embedCode).toBe(
      '<iframe src="https://example.com/slides/embed/42?page=1" class="o_wslides_iframe_viewer" allowFullScreen="true" allow="clipboard-write" height="315" width="420" frameborder="0" aria-label="Embed code"></iframe>',
    );
    expect(codes.embedCodeExternal).toBe(
      '<iframe src="https://example.com/slides/embed_external/42?page=1" class="o_wslides_iframe_viewer" allowFullScreen="true" allow="clipboard-write" height="315" width="420" frameborder="0" aria-label="Embed code"></iframe>',
    );
  });

  test('a trailing slash is stripped and url rewriting applies', () => {
    const codes = embedCodes({
      ...base,
      baseUrl: 'https://example.com/',
      slideCategory: 'document',
      urlFor: (path) => `/en${path}`,
    });
    expect(codes.embedCode).toContain('src="https://example.com/en/slides/embed/42?page=1"');
  });

  test('an article has no embed code', () => {
    expect(embedCodes({ ...base, slideCategory: 'article' })).toEqual({
      embedCode: null,
      embedCodeExternal: null,
    });
  });
});

describe('embedIncrementUrl (_embed_increment, :749-773)', () => {
  test('a URL with a host is stored as-is', () => {
    expect(embedIncrementUrl('https://someexternalwebsite.com')).toBe(
      'https://someexternalwebsite.com',
    );
    expect(embedIncrementUrl('//host.example/path')).toBe('//host.example/path');
  });

  test('a URL without a host is stored as the empty value', () => {
    expect(embedIncrementUrl('')).toBeNull();
    expect(embedIncrementUrl('/relative/path')).toBeNull();
  });
});

describe('embedWebsiteName (slide_embed.py:19-22)', () => {
  test('the URL or Unknown Website', () => {
    expect(embedWebsiteName('https://someexternalwebsite.com')).toBe(
      'https://someexternalwebsite.com',
    );
    expect(embedWebsiteName(null)).toBe('Unknown Website');
  });
});
