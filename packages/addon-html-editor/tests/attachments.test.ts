import { describe, expect, test } from 'bun:test';

import {
  attachmentImageSrc,
  attachmentLocalUrl,
  isSupportedImageMimetype,
  MEDIA_FIELDS,
  SUPPORTED_IMAGE_MIMETYPES,
} from '../index';

// Ported from odoo-old/addons/html_editor/models/ir_attachment.py
// (commit 67611077d3ee).

describe('supported image mimetypes', () => {
  test('lists the Odoo image mimetypes', () => {
    expect(Object.keys(SUPPORTED_IMAGE_MIMETYPES)).toHaveLength(7);
    expect(SUPPORTED_IMAGE_MIMETYPES['image/webp']).toBe('.webp');
  });

  test('ignores parameters and rejects non images', () => {
    expect(isSupportedImageMimetype('image/png')).toBe(true);
    expect(isSupportedImageMimetype('image/png; charset=binary')).toBe(true);
    expect(isSupportedImageMimetype('text/plain')).toBe(false);
    expect(isSupportedImageMimetype(null)).toBe(false);
  });
});

describe('attachmentLocalUrl', () => {
  test('keeps an existing url', () => {
    expect(attachmentLocalUrl({ id: 3, name: 'a', url: '/x' })).toBe('/x');
  });

  test('falls back to the web image url with the checksum', () => {
    expect(attachmentLocalUrl({ id: 3, name: 'a', checksum: 'abc' })).toBe(
      '/web/image/3?unique=abc',
    );
  });
});

describe('attachmentImageSrc', () => {
  test('unsupported mimetypes have no src', () => {
    expect(attachmentImageSrc({ id: 3, name: 'a', mimetype: 'text/plain' })).toBe(false);
    const mediaFields = MEDIA_FIELDS as readonly string[];
    expect(mediaFields).toContain('image_src');
  });

  test('local url type is used as-is', () => {
    expect(
      attachmentImageSrc({ id: 3, name: 'a.png', mimetype: 'image/png', type: 'url', url: '/x' }),
    ).toBe('/x');
  });

  test('external url type redirects', () => {
    expect(
      attachmentImageSrc({
        id: 3,
        name: 'a.png',
        mimetype: 'image/png',
        type: 'url',
        url: 'https://x/y',
      }),
    ).toBe('/web/image/3-redirect/a.png');
  });

  test('binary attachment with checksum and no url', () => {
    expect(
      attachmentImageSrc({
        id: 3,
        name: 'a.png',
        mimetype: 'image/png',
        checksum: 'abcdef1234',
      }),
    ).toBe('/web/image/3-abcdef12/a.png');
  });

  test('binary attachment with a url keeps its query', () => {
    expect(
      attachmentImageSrc({
        id: 3,
        name: 'a.png',
        mimetype: 'image/png',
        checksum: 'abcdef1234',
        url: '/base?x=1',
      }),
    ).toBe('/base?x=1&unique=abcdef12');
  });

  test('a missing checksum is unique=0', () => {
    expect(attachmentImageSrc({ id: 3, name: 'a.png', mimetype: 'image/png' })).toBe(
      '/web/image/3-0/a.png',
    );
  });
});
