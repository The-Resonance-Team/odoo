// Pure ports of the Odoo 20 mail.render.mixin post-processing.
// Source: odoo-old/addons/mail/models/mail_render_mixin.py and
// odoo-old/odoo/tools/urls.py (pinned 67611077d3ee):
//   _replace_local_links          mail_render_mixin.py:152-192
//   _render_template_postprocess  mail_render_mixin.py:659-676
//   urljoin                       odoo/tools/urls.py:20-81
// Recordsets, the web.base.url lookup and Markup safety stay in the caller.

// The four substitutions of _replace_local_links (mail_render_mixin.py:175-191).
const SOURCE_ATTR_REGEX = /(<(?:img|v:fill|v:image)(?=\s)[^>]*\ssrc=")(\/[^/][^"]+)/g;
const HREF_ATTR_REGEX = /(<a(?=\s)[^>]*\shref=")(\/[^/][^"]+)/g;
const BACKGROUND_ATTR_REGEX = /(<[\w-]+(?=\s)[^>]*\sbackground=")(\/[^/][^"]+)/g;
const STYLE_URL_REGEX = /(<[^>]+\bstyle=['"][^'"]+\burl\((?:&#34;|'|&quot;|&#39;|")?)(\/[^'")]+)/g;

interface SplitUrl {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

function splitUrl(url: string): SplitUrl {
  const match =
    /^(?:([a-zA-Z][a-zA-Z0-9+.-]*):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/.exec(url);
  return {
    scheme: match?.[1] ?? '',
    netloc: match?.[2] ?? '',
    path: match?.[3] ?? '',
    query: match?.[4] ?? '',
    fragment: match?.[5] ?? '',
  };
}

/**
 * `e_path.lstrip('/\\\x00-\x20')` from urljoin: slashes, backslashes and every
 * code point up to space are dropped from the start of the extra path.
 */
function stripLeadingPathCharacters(path: string): string {
  let index = 0;
  while (index < path.length) {
    const code = path.charCodeAt(index);
    if (path[index] !== '/' && path[index] !== '\\' && code > 0x20) {
      break;
    }
    index += 1;
  }
  return path.slice(index);
}

/** The UTF-8 bytes of a string (no TextEncoder: the package compiles without DOM libs). */
function utf8Encode(text: string): number[] {
  const bytes: number[] = [];
  for (const character of text) {
    const codePoint = character.codePointAt(0) as number;
    if (codePoint < 0x80) {
      bytes.push(codePoint);
    } else if (codePoint < 0x800) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint < 0x10000) {
      bytes.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    }
  }
  return bytes;
}

/** Strict UTF-8 decode: an invalid sequence throws, like Python's errors='strict'. */
function utf8Decode(bytes: readonly number[]): string {
  let out = '';
  let index = 0;
  while (index < bytes.length) {
    const first = bytes[index] as number;
    if (first < 0x80) {
      out += String.fromCharCode(first);
      index += 1;
      continue;
    }
    let length: number;
    let codePoint: number;
    let minimum: number;
    if ((first & 0xe0) === 0xc0) {
      length = 2;
      codePoint = first & 0x1f;
      minimum = 0x80;
    } else if ((first & 0xf0) === 0xe0) {
      length = 3;
      codePoint = first & 0x0f;
      minimum = 0x800;
    } else if ((first & 0xf8) === 0xf0) {
      length = 4;
      codePoint = first & 0x07;
      minimum = 0x10000;
    } else {
      throw new Error('Invalid UTF-8 start byte');
    }
    if (index + length > bytes.length) {
      throw new Error('Truncated UTF-8 sequence');
    }
    for (let offset = 1; offset < length; offset += 1) {
      const next = bytes[index + offset] as number;
      if ((next & 0xc0) !== 0x80) {
        throw new Error('Invalid UTF-8 continuation byte');
      }
      codePoint = (codePoint << 6) | (next & 0x3f);
    }
    const isSurrogate = codePoint >= 0xd800 && codePoint <= 0xdfff;
    if (codePoint < minimum || codePoint > 0x10ffff || isSurrogate) {
      throw new Error('Invalid UTF-8 code point');
    }
    out += String.fromCodePoint(codePoint);
    index += length;
  }
  return out;
}

/** urllib.parse.unquote(path, errors='strict'): percent escapes become UTF-8 bytes. */
function unquote(path: string): string {
  const bytes: number[] = [];
  for (let index = 0; index < path.length; index += 1) {
    const char = path[index] as string;
    const hex = path.slice(index + 1, index + 3);
    if (char === '%' && /^[0-9A-Fa-f]{2}$/.test(hex)) {
      bytes.push(Number.parseInt(hex, 16));
      index += 2;
    } else {
      const codePoint = path.codePointAt(index) as number;
      const text = String.fromCodePoint(codePoint);
      bytes.push(...utf8Encode(text));
      index += text.length - 1;
    }
  }
  return utf8Decode(bytes);
}

/** _contains_dot_segments (urls.py:7-10): dot segments after percent-decoding. */
function hasDotSegments(path: string): boolean {
  return unquote(path)
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

/** _is_within_path (urls.py:13-17). */
function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

const NETLOC_SCHEMES: ReadonlySet<string> = new Set([
  'file',
  'ftp',
  'ftps',
  'git',
  'git+ssh',
  'http',
  'https',
  'nfs',
  'rsync',
  'sftp',
  'ssh',
  'svn',
  'svn+ssh',
  'ws',
  'wss',
]);

/** urllib.parse.urlunsplit, keeping the netloc marker of the known schemes. */
function urlUnsplit(parts: SplitUrl): string {
  let url = parts.path;
  if (parts.netloc || (parts.scheme && NETLOC_SCHEMES.has(parts.scheme) && !url.startsWith('//'))) {
    if (url && !url.startsWith('/')) {
      url = `/${url}`;
    }
    url = `//${parts.netloc}${url}`;
  }
  if (parts.scheme) {
    url = `${parts.scheme}:${url}`;
  }
  if (parts.query) {
    url = `${url}?${parts.query}`;
  }
  if (parts.fragment) {
    url = `${url}#${parts.fragment}`;
  }
  return url;
}

/**
 * Odoo `tools.urls.urljoin` (odoo/tools/urls.py:20-81) for string URLs: keep
 * the base scheme and host, append the extra path after the base path (a
 * path-absolute extra does not replace it, unlike an RFC 3986 join),
 * normalize duplicate slashes and refuse dot segments after percent-decoding.
 * An extra with a scheme or host must match the base and stay within its path.
 */
function joinUrl(base: string, extra: string): string {
  const baseUrl = splitUrl(base);
  const extraUrl = splitUrl(extra);
  let extraPath = extraUrl.path;
  if (extraUrl.scheme || extraUrl.netloc) {
    if (
      extraUrl.scheme !== baseUrl.scheme ||
      extraUrl.netloc !== baseUrl.netloc ||
      !isWithinPath(extraPath, baseUrl.path)
    ) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraPath = extraPath.slice(baseUrl.path.length);
  }
  let path = baseUrl.path;
  if (extraPath) {
    path = `${path}/${stripLeadingPathCharacters(extraPath)}`;
  }
  path = path.replace(/\/+/g, '/');
  if (hasDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }
  return urlUnsplit({ ...extraUrl, scheme: baseUrl.scheme, netloc: baseUrl.netloc, path });
}

/**
 * `_replace_local_links` (mail_render_mixin.py:152-192): in an HTML string,
 * prefix every local link (a single leading slash) of an img/v:fill/v:image
 * src, an a href, a background attribute and a style url() with the base URL,
 * using Odoo's urljoin. Falsy HTML is returned unchanged. Odoo keeps the
 * Markup wrapper of the input; strings have no wrapper here.
 */
export function replaceLocalLinks(html: string, baseUrl: string): string {
  if (!html) {
    return html;
  }
  const substitute = (_match: string, prefix: string, relative: string): string =>
    prefix + joinUrl(baseUrl, relative);
  return html
    .replace(SOURCE_ATTR_REGEX, substitute)
    .replace(HREF_ATTR_REGEX, substitute)
    .replace(BACKGROUND_ATTR_REGEX, substitute)
    .replace(STYLE_URL_REGEX, substitute);
}

/**
 * `_render_template_postprocess` (mail_render_mixin.py:659-676): replace local
 * links in every rendered value of the map, including falsy record ids.
 * With a model each record id resolves its base URL through
 * `get_base_url()` (the caller browses the record); without one the base URL
 * is empty and `_replace_local_links` falls back to web.base.url. Returns a
 * new map, where Odoo mutates its dict in place.
 */
export function postprocessTemplateRender(
  model: string | null | undefined,
  rendered: ReadonlyMap<bigint | null, string>,
  baseUrlForResId: (resId: bigint | null) => string | null | undefined,
  webBaseUrl: string,
): Map<bigint | null, string> {
  const results = new Map<bigint | null, string>();
  for (const [resId, renderedHtml] of rendered) {
    const baseUrl = model ? baseUrlForResId(resId) : null;
    results.set(resId, replaceLocalLinks(renderedHtml, baseUrl || webBaseUrl));
  }
  return results;
}
