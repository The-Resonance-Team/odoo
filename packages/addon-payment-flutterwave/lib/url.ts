// Private port of the subset of Odoo's `odoo.tools.urls.urljoin` used by
// `payment_flutterwave`: a trusted base URL joined with a relative endpoint or
// route. Not exported from the package root.

interface UrlParts {
  scheme: string;
  netloc: string;
  path: string;
  query: string;
  fragment: string;
}

const URL_PATTERN =
  /^(?:([a-zA-Z][a-zA-Z0-9+.-]*):)?(?:\/\/([^/?#]*))?([^?#]*)(?:\?([^#]*))?(?:#([\s\S]*))?$/;

function splitUrl(url: string): UrlParts {
  const match = URL_PATTERN.exec(url);
  if (!match) throw new Error(`Invalid URL: ${url}`);
  const [, scheme = '', netloc = '', path = '', query = '', fragment = ''] = match;
  return { scheme, netloc, path, query, fragment };
}

function urlUnsplit(parts: UrlParts): string {
  let path = parts.path;
  if (parts.netloc && path && !path.startsWith('/')) path = `/${path}`;
  const scheme = parts.scheme ? `${parts.scheme}:` : '';
  const netloc = parts.netloc ? `//${parts.netloc}` : '';
  const query = parts.query ? `?${parts.query}` : '';
  const fragment = parts.fragment ? `#${parts.fragment}` : '';
  return `${scheme}${netloc}${path}${query}${fragment}`;
}

function containsDotSegments(path: string): boolean {
  // Most servers decode the URL before resolving dot segments (urls.py:7-10).
  const decodedPath = decodeURIComponent(path);
  return decodedPath.split('/').some((segment) => segment === '.' || segment === '..');
}

function stripLeadingUnsafe(path: string): string {
  let index = 0;
  while (index < path.length) {
    const character = path[index];
    if (character === '/' || character === '\\' || character.charCodeAt(0) <= 0x20) {
      index += 1;
    } else {
      break;
    }
  }
  return path.slice(index);
}

function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) return false;
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

/**
 * Join a trusted base URL with a relative URL (odoo/tools/urls.py:20-81).
 * Keeps the base scheme and host, rejects an absolute extra URL that escapes
 * the base, forbids dot segments and merges query/fragment from `extra`.
 */
export function joinUrl(base: string, extra: string): string {
  const baseParts = splitUrl(base);
  const extraParts = splitUrl(extra);
  let path = baseParts.path;
  let extraPath = extraParts.path;

  if (extraParts.scheme || extraParts.netloc) {
    if (
      extraParts.scheme !== baseParts.scheme ||
      extraParts.netloc !== baseParts.netloc ||
      !isWithinPath(extraPath, path)
    ) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraPath = extraPath.slice(path.length);
  }

  if (extraPath) {
    // A leading slash/backslash/control character could resolve as absolute in
    // a browser redirect (urls.py:69-73).
    extraPath = stripLeadingUnsafe(extraPath);
    path = `${path}/${extraPath}`;
  }

  path = path.replace(/\/+/g, '/');
  if (containsDotSegments(path)) throw new Error('Dot segments are not allowed');

  return urlUnsplit({
    ...baseParts,
    path,
    query: extraParts.query,
    fragment: extraParts.fragment,
  });
}
