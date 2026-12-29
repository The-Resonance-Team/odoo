// Private port of odoo.tools.urls.urljoin (odoo/tools/urls.py:22-81), the join
// used by every Toss Payments URL. It keeps the base scheme and host, merges
// path/query/fragment, and rejects absolute extras or dot segments. It is not
// an entry point; the provider and transaction functions exercise it.

interface SplitUrl {
  readonly scheme: string;
  readonly netloc: string;
  readonly path: string;
  readonly query: string;
  readonly fragment: string;
}

/** A minimal urlsplit: scheme, netloc, path, query and fragment. */
function splitUrl(url: string): SplitUrl {
  let rest = url;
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
  let scheme = '';
  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(rest);
  if (schemeMatch) {
    scheme = schemeMatch[1];
    rest = rest.slice(schemeMatch[0].length);
  }
  let netloc = '';
  if (rest.startsWith('//')) {
    const slashIndex = rest.indexOf('/', 2);
    netloc = slashIndex === -1 ? rest.slice(2) : rest.slice(2, slashIndex);
    rest = slashIndex === -1 ? '' : rest.slice(slashIndex);
  }
  return { scheme, netloc, path: rest, query, fragment };
}

function unsplitUrl(parts: SplitUrl): string {
  let url = parts.path;
  if (parts.netloc || (parts.scheme && url.slice(0, 2) !== '//')) {
    if (url && url[0] !== '/') {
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

/** `_is_within_path` (urls.py:11-16). */
function isWithinPath(path: string, basePath: string): boolean {
  if (!path.startsWith(basePath)) {
    return false;
  }
  const remainder = path.slice(basePath.length);
  return remainder === '' || remainder.startsWith('/') || basePath.endsWith('/');
}

/** `_contains_dot_segments` (urls.py:6-9): decoded path segments equal to . or .. */
function containsDotSegments(path: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    decoded = path;
  }
  return decoded.split('/').some((segment) => segment === '.' || segment === '..');
}

/** Strip leading '/', '\\' and C0 control/space characters from the extra path. */
function stripLeadingJunk(value: string): string {
  let index = 0;
  while (index < value.length) {
    const code = value.charCodeAt(index);
    if (code > 0x20 && value[index] !== '/' && value[index] !== '\\') break;
    index += 1;
  }
  return value.slice(index);
}

/**
 * `urljoin(base, extra)` (urls.py:22-81): join a trusted base URL with a
 * relative URL safely, raising on absolute extras that do not match the base
 * or on dot segments.
 */
export function urljoin(base: string, extra: string): string {
  const baseParts = splitUrl(base);
  const extraParts = splitUrl(extra);

  let extraPath = extraParts.path;
  if (extraParts.scheme || extraParts.netloc) {
    if (
      extraParts.scheme !== baseParts.scheme ||
      extraParts.netloc !== baseParts.netloc ||
      !isWithinPath(extraPath, baseParts.path)
    ) {
      throw new Error('Extra URL must use same scheme and host as base, and begin with base path');
    }
    extraPath = extraPath.slice(baseParts.path.length);
  }

  let path = baseParts.path;
  if (extraPath) {
    extraPath = stripLeadingJunk(extraPath);
    path = `${path}/${extraPath}`;
  }

  // normalize: foo//bar -> foo/bar
  path = path.replace(/\/+/g, '/');

  if (containsDotSegments(path)) {
    throw new Error('Dot segments are not allowed');
  }

  return unsplitUrl({
    scheme: baseParts.scheme,
    netloc: baseParts.netloc,
    path,
    query: extraParts.query,
    fragment: extraParts.fragment,
  });
}
