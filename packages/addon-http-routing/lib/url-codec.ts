/**
 * Small pure URL/string helpers the routing tools rely on. They mirror the
 * Python functions Odoo calls (str.partition, werkzeug url_join/quote_plus/
 * unquote_plus) instead of the browser URL API, which handles relative paths
 * differently.
 */

/** `str.partition`: [before, separator or '', after]. */
export function partition(value: string, separator: string): [string, string, string] {
  const index = value.indexOf(separator);
  if (index === -1) {
    return [value, '', ''];
  }
  return [value.slice(0, index), separator, value.slice(index + separator.length)];
}

export type UrlParts = {
  scheme: string;
  netloc: string;
  path: string;
  query: string;
  fragment: string;
};

/** The subset of urllib.parse.urlsplit the routing code reads. */
export function splitUrl(value: string): UrlParts {
  let rest = value;
  let scheme = '';
  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(rest);
  if (schemeMatch) {
    scheme = schemeMatch[1];
    rest = rest.slice(schemeMatch[0].length);
  }
  let netloc = '';
  if (rest.startsWith('//')) {
    const authorityEnd = rest.slice(2).search(/[/?#]/);
    if (authorityEnd === -1) {
      netloc = rest.slice(2);
      rest = '';
    } else {
      netloc = rest.slice(2, 2 + authorityEnd);
      rest = rest.slice(2 + authorityEnd);
    }
  }
  let fragment = '';
  const hashIndex = rest.indexOf('#');
  if (hashIndex !== -1) {
    fragment = rest.slice(hashIndex + 1);
    rest = rest.slice(0, hashIndex);
  }
  let query = '';
  const queryIndex = rest.indexOf('?');
  if (queryIndex !== -1) {
    query = rest.slice(queryIndex + 1);
    rest = rest.slice(0, queryIndex);
  }
  return { scheme, netloc, path: rest, query, fragment };
}

/** `werkzeug.url_unparse`. */
export function joinUrlParts(parts: UrlParts): string {
  let url = '';
  if (parts.netloc || (parts.scheme && parts.path.startsWith('/'))) {
    const path = parts.path && !parts.path.startsWith('/') ? `/${parts.path}` : parts.path;
    url = `//${parts.netloc}${path}`;
  } else if (parts.path) {
    url = parts.path;
  }
  if (parts.scheme) {
    url = `${parts.scheme}:${url}`;
  }
  if (parts.query) {
    url += `?${parts.query}`;
  }
  if (parts.fragment) {
    url += `#${parts.fragment}`;
  }
  return url;
}

/**
 * `werkzeug.urls.url_join`: join a base URL and a possibly relative URL,
 * resolving dot segments the way the deprecated werkzeug helper did.
 */
export function joinUrl(base: string, url: string): string {
  if (!base) {
    return url;
  }
  if (!url) {
    return base;
  }
  const baseParts = splitUrl(base);
  const urlParts = splitUrl(url);
  if (urlParts.scheme && urlParts.scheme !== baseParts.scheme) {
    return url;
  }
  if (urlParts.netloc) {
    return joinUrlParts(urlParts);
  }
  let query = urlParts.query;
  let segments: string[];
  if (urlParts.path.startsWith('/')) {
    segments = urlParts.path.split('/');
  } else if (!urlParts.path) {
    segments = baseParts.path.split('/');
    if (!query) {
      query = baseParts.query;
    }
  } else {
    segments = baseParts.path.split('/').slice(0, -1).concat(urlParts.path.split('/'));
  }
  if (segments.length && segments[segments.length - 1] === '.') {
    segments[segments.length - 1] = '';
  }
  segments = segments.filter((segment) => segment !== '.');
  for (;;) {
    let removed = false;
    for (let index = 1; index < segments.length - 1; index += 1) {
      if (segments[index] === '..' && segments[index - 1] !== '' && segments[index - 1] !== '..') {
        segments.splice(index - 1, 2);
        removed = true;
        break;
      }
    }
    if (!removed) {
      break;
    }
  }
  while (segments.length >= 2 && segments[0] === '' && segments[1] === '..') {
    segments.splice(1, 1);
  }
  return joinUrlParts({
    scheme: baseParts.scheme,
    netloc: baseParts.netloc,
    path: segments.join('/'),
    query,
    fragment: urlParts.fragment,
  });
}

const ALWAYS_SAFE = new Set('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~');

/** `werkzeug.urls.url_quote_plus`: UTF-8 percent encoding, space as '+'. */
export function quotePlus(value: string, safe = ''): string {
  const safeBytes = new Set([...ALWAYS_SAFE, ...safe]);
  const bytes = new TextEncoder().encode(value);
  let encoded = '';
  for (const byte of bytes) {
    const char = String.fromCharCode(byte);
    if (byte < 128 && safeBytes.has(char)) {
      encoded += char;
    } else if (byte === 32) {
      encoded += '+';
    } else {
      encoded += `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    }
  }
  return encoded;
}

/** `werkzeug.urls.url_unquote_plus`: '+' as space, lenient UTF-8 decoding. */
export function unquotePlus(value: string): string {
  const spaced = value.replace(/\+/g, ' ');
  try {
    return decodeURIComponent(spaced);
  } catch {
    const bytes: number[] = [];
    for (let index = 0; index < spaced.length;) {
      const hex = spaced.slice(index + 1, index + 3);
      if (spaced[index] === '%' && /^[0-9a-fA-F]{2}$/.test(hex)) {
        bytes.push(Number.parseInt(hex, 16));
        index += 3;
      } else {
        const codePoint = spaced.codePointAt(index) ?? 0;
        const char = String.fromCodePoint(codePoint);
        bytes.push(...new TextEncoder().encode(char));
        index += char.length;
      }
    }
    return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
  }
}
