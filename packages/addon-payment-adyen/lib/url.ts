// Pure port of the parts of `odoo.tools.urls.urljoin` that payment_adyen uses.
// Source: odoo-old/odoo/tools/urls.py. Odoo keeps the scheme and host of the
// trusted base, refuses absolute or escaping extras, collapses slashes and
// rejects dot segments; this module keeps those decisions for full base URLs.

const BASE_URL_RE = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]+)([^?#]*)/i;

/** `urljoin(base, extra)` for a full base URL and a relative extra. */
export function joinUrl(base: string, extra: string): string {
  const baseMatch = BASE_URL_RE.exec(base);
  if (!baseMatch) throw new Error(`Base URL must be absolute: ${base}`);
  const [, scheme, authority, basePath] = baseMatch;

  if (/^[a-z][a-z0-9+.-]*:/i.test(extra) || extra.startsWith('//')) {
    throw new Error('Extra URL must be relative to the base URL');
  }

  const hashIndex = extra.indexOf('#');
  const fragment = hashIndex >= 0 ? extra.slice(hashIndex) : '';
  const beforeHash = hashIndex >= 0 ? extra.slice(0, hashIndex) : extra;
  const queryIndex = beforeHash.indexOf('?');
  const query = queryIndex >= 0 ? beforeHash.slice(queryIndex) : '';
  const rawPath = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
  const extraPath = rawPath.replace(/^[/\\]+/, '');

  const trimmedBase = (basePath ?? '').replace(/\/+$/, '');
  let path = `${trimmedBase}/${extraPath}`.replace(/\/+/g, '/');
  if (path.split('/').some((segment) => segment === '.' || segment === '..')) {
    throw new Error('Dot segments are not allowed');
  }
  if (!path.startsWith('/')) path = `/${path}`;

  return `${scheme}://${authority}${path}${query}${fragment}`;
}
