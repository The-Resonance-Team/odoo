// URL helpers shared by the website_hr_recruitment ports.
//
// `urlJoin` is Odoo 20 odoo/tools/urls.py (pinned odoo-old checkout), the
// helper behind hr.job._compute_full_url (models/hr_job.py:76) and
// hr.recruitment.source._compute_url (models/hr_recruitment_source.py:17).
//
// `urlEncode` is the werkzeug url_encode Odoo patches in
// odoo/_monkeypatches/werkzeug.py:465-490 and :586-591 (None values are
// skipped, spaces become '+', only [A-Za-z0-9_.-~] stay unescaped), used by
// models/hr_recruitment_source.py:19-23.

interface SplitUrl {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

/** urllib.parse.urlsplit for the URL shapes this addon builds. */
function splitUrl(url: string): SplitUrl {
  const match =
    /^(?:([a-zA-Z][a-zA-Z0-9+.-]*):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#([\s\S]*))?$/.exec(
      url,
    );
  if (!match) {
    return { scheme: '', netloc: '', path: url, query: '', fragment: '' };
  }
  return {
    scheme: (match[1] ?? '').toLowerCase(),
    netloc: match[2] ?? '',
    path: match[3] ?? '',
    query: match[4] ?? '',
    fragment: match[5] ?? '',
  };
}

/** urllib.parse.urlunsplit. */
function urlUnsplit(parts: SplitUrl): string {
  const scheme = parts.scheme ? `${parts.scheme}:` : '';
  const netloc = parts.netloc ? `//${parts.netloc}` : '';
  const query = parts.query ? `?${parts.query}` : '';
  const fragment = parts.fragment ? `#${parts.fragment}` : '';
  return `${scheme}${netloc}${parts.path}${query}${fragment}`;
}

/** odoo/tools/urls.py:15-19 `_is_within_path`. */
function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return !remainder || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * urllib.parse.unquote(path, errors='strict'): percent-escaped UTF-8 bytes are
 * decoded, malformed escapes stay literal and invalid UTF-8 throws.
 */
function unquoteStrict(value: string): string {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let result = '';
  let index = 0;
  while (index < value.length) {
    if (value[index] === '%' && /^[0-9a-fA-F]{2}$/.test(value.slice(index + 1, index + 3))) {
      const bytes: number[] = [];
      while (
        index < value.length &&
        value[index] === '%' &&
        /^[0-9a-fA-F]{2}$/.test(value.slice(index + 1, index + 3))
      ) {
        bytes.push(Number.parseInt(value.slice(index + 1, index + 3), 16));
        index += 3;
      }
      result += decoder.decode(new Uint8Array(bytes));
    } else {
      result += value[index];
      index += 1;
    }
  }
  return result;
}

/** odoo/tools/urls.py:6-9 `_contains_dot_segments`. */
function containsDotSegments(path: string): boolean {
  return unquoteStrict(path)
    .split('/')
    .some((segment) => segment === '.' || segment === '..');
}

/**
 * odoo/tools/urls.py:20-90 `urljoin`: join a trusted base URL with a relative
 * URL. An absolute extra must share the base scheme, host and path prefix; the
 * result keeps the base scheme and host, merges path/query/fragment, refuses
 * dot segments and normalizes repeated slashes.
 */
export function urlJoin(base: string, extra: string): string {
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
    // e_path.lstrip('/\\' plus every character <= space) (odoo/tools/urls.py:79-84)
    let start = 0;
    while (start < extraPath.length) {
      const code = extraPath.charCodeAt(start);
      if (extraPath[start] !== '/' && extraPath[start] !== '\\' && code > 0x20) {
        break;
      }
      start += 1;
    }
    extraPath = extraPath.slice(start);
    path = `${path}/${extraPath}`;
  }
  path = path.replace(/\/+/g, '/');

  if (containsDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }

  return urlUnsplit({
    scheme: baseUrl.scheme,
    netloc: baseUrl.netloc,
    path,
    query: extraUrl.query,
    fragment: extraUrl.fragment,
  });
}

/** _fast_url_quote_plus (odoo/_monkeypatches/werkzeug.py:586-591). */
function quotePlus(value: string): string {
  let result = '';
  for (const byte of new TextEncoder().encode(value)) {
    const char = String.fromCharCode(byte);
    if (byte === 0x20) {
      result += '+';
    } else if (/[A-Za-z0-9_.\-~]/.test(char)) {
      result += char;
    } else {
      result += `%${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    }
  }
  return result;
}

/**
 * werkzeug `url_encode` as patched by Odoo
 * (odoo/_monkeypatches/werkzeug.py:465-490): insertion order is kept, a null
 * value is omitted, and keys and values are quote_plus encoded.
 */
export function urlEncode(values: Readonly<Record<string, string | null | undefined>>): string {
  const pairs: string[] = [];
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined) {
      continue;
    }
    pairs.push(`${quotePlus(key)}=${quotePlus(value)}`);
  }
  return pairs.join('&');
}
