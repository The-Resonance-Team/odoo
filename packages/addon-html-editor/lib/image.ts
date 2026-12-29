// Pure port of the image helpers.
// Source: odoo-old/addons/html_editor/static/src/utils/image.js
// (commit 67611077d3ee). Fetching, DOM images and computed styles stay with
// the caller.

import { isColorGradient } from './color';

export const SUPPORTED_MIMETYPES = [
  'image/gif',
  'image/jpe',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/svg+xml',
  'image/webp',
];

export interface BackgroundImageParts {
  url?: string;
  gradient?: string;
}

/** Extract url and gradient parts from a background-image CSS value. */
export function backgroundImageCssToParts(css = ''): BackgroundImageParts {
  const parts: BackgroundImageParts = {};
  if (css.startsWith('url(')) {
    const urlEnd = css.indexOf(')') + 1;
    parts.url = css.substring(0, urlEnd).trim();
    const commaPos = css.indexOf(',', urlEnd);
    css = commaPos > 0 ? css.substring(commaPos + 1) : '';
  }
  if (isColorGradient(css)) {
    parts.gradient = css.trim();
  }
  return parts;
}

/** Combine url and gradient parts into a background-image CSS value. */
export function backgroundImagePartsToCss(parts: BackgroundImageParts): string {
  return [parts.url, parts.gradient].filter(Boolean).join(', ') || '';
}

/**
 * Parse an element's background-image url. Relative URLs are made relative
 * to the given origin, like the browser's window.location.origin.
 */
export function getBgImageURLFromURL(url: string, origin = 'http://localhost'): string {
  const match = url.match(/^url\((['"])(.*?)\1\)$/);
  if (!match) {
    return '';
  }
  const matchedURL = match[2];
  const fullURL = new URL(matchedURL, origin);
  if (fullURL.origin === origin) {
    return fullURL.href.slice(fullURL.origin.length);
  }
  return matchedURL;
}
